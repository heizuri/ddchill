# Bot Discord de DDChill : compte les membres et les personnes en ligne.
# - son statut affiche les chiffres, mis à jour toutes les 10 minutes ;
# - la commande /stats les donne tout de suite ;
# - chaque relevé est ajouté à historique.csv (uniquement des totaux, aucun pseudo).
# Windows PowerShell suffit, rien à installer. Lancer avec lancer-bot.cmd. Guide : LISEZMOI.md
param(
    [string]$Serveur = '1565530032976306216',
    [string]$Api = 'https://discord.com/api/v10',
    [int]$Minutes = 10,
    [switch]$NouveauJeton
)
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$fichierJeton = Join-Path $PSScriptRoot '.jeton'
$historique = Join-Path $PSScriptRoot 'historique.csv'

function Write-Log($texte) { Write-Host "$(Get-Date -Format 'HH:mm:ss')  $texte" }

# Petite fenêtre pour coller le jeton (Ctrl+V). Il s'affiche en points.
function Show-Saisie {
    Add-Type -AssemblyName System.Windows.Forms, System.Drawing
    $police = New-Object Drawing.Font('Segoe UI', 11)
    $fenetre = New-Object Windows.Forms.Form -Property @{ Text = 'Bot DDChill'; Font = $police; ClientSize = '460,170'; StartPosition = 'CenterScreen'; TopMost = $true; FormBorderStyle = 'FixedDialog'; MaximizeBox = $false }
    $texte = New-Object Windows.Forms.Label -Property @{ Text = 'Colle ici le jeton du bot (Ctrl+V) :'; Location = '20,20'; AutoSize = $true }
    $champ = New-Object Windows.Forms.TextBox -Property @{ Name = 'jeton'; Location = '20,55'; Width = 420; UseSystemPasswordChar = $true }
    $bouton = New-Object Windows.Forms.Button -Property @{ Text = 'Lancer le bot'; Location = '290,105'; Size = '150,40'; DialogResult = 'OK' }
    $fenetre.Controls.AddRange(@($texte, $champ, $bouton))
    $fenetre.AcceptButton = $bouton
    $fenetre.Add_Shown({ $fenetre.Activate(); $champ.Focus() })
    if ($fenetre.ShowDialog() -eq 'OK') { $champ.Text.Trim() }
}

# Le jeton est demandé une fois, puis gardé chiffré : seul ce compte Windows peut le relire.
function Get-Jeton {
    if ($env:DDCHILL_BOT_TOKEN) { return $env:DDCHILL_BOT_TOKEN }
    if ($NouveauJeton -or -not (Test-Path $fichierJeton)) {
        $texte = Show-Saisie
        if (-not $texte) { Write-Host 'Aucun jeton donné. Relance le bot quand tu l''as copié.' -ForegroundColor Yellow; exit 1 }
        $saisie = ConvertTo-SecureString $texte -AsPlainText -Force
        $saisie | ConvertFrom-SecureString | Set-Content $fichierJeton
    }
    $secret = Get-Content $fichierJeton | ConvertTo-SecureString
    (New-Object Net.NetworkCredential('', $secret)).Password.Trim()
}

function Invoke-Discord([string]$methode, [string]$chemin, $corps) {
    $options = @{
        Method = $methode; Uri = "$Api$chemin"; TimeoutSec = 15; UseBasicParsing = $true
        UserAgent = 'DiscordBot (https://discord.com, 1.0)'; Headers = @{ Authorization = "Bot $jeton" }
    }
    if ($null -ne $corps) {
        $options.ContentType = 'application/json; charset=utf-8'
        $options.Body = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $corps -Depth 10 -Compress))
    }
    Invoke-RestMethod @options
}

function Get-Chiffres([string]$id) {
    $g = Invoke-Discord GET "/guilds/${id}?with_counts=true"
    [pscustomobject]@{ Membres = [int]$g.approximate_member_count; EnLigne = [int]$g.approximate_presence_count }
}

function Send-Passerelle($message) {
    $octets = [Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $message -Depth 10 -Compress))
    $envoi = $socket.SendAsync([ArraySegment[byte]]::new($octets), 'Text', $true, [Threading.CancellationToken]::None)
    if (-not $envoi.Wait(10000)) { throw 'Envoi trop long.' }
}

function Update-Statut {
    $c = Get-Chiffres $Serveur
    Send-Passerelle @{ op = 3; d = @{ since = $null; status = 'online'; afk = $false
            activities = @(@{ name = 'stats'; type = 4; state = "$($c.EnLigne) en ligne sur $($c.Membres) membres" }) } }
    if (-not (Test-Path $historique)) { 'date;membres;en_ligne' | Set-Content $historique -Encoding UTF8 }
    try { "$(Get-Date -Format 'yyyy-MM-dd HH:mm');$($c.Membres);$($c.EnLigne)" | Add-Content $historique -Encoding UTF8 }
    catch { Write-Log 'historique.csv est ouvert ailleurs : relevé non enregistré.' }
    Write-Log "$($c.Membres) membres, $($c.EnLigne) en ligne"
}

function Send-Stats($interaction) {
    try {
        $c = Get-Chiffres $interaction.guild_id
        $data = @{ embeds = @(@{ title = 'DDChill'; color = 0xC01A92; fields = @(
                        @{ name = 'Membres'; value = "**$($c.Membres)**"; inline = $true }
                        @{ name = 'En ligne'; value = "**$($c.EnLigne)**"; inline = $true }) }) }
    }
    catch { $data = @{ content = 'Impossible de lire les chiffres pour le moment. Réessaie dans une minute.'; flags = 64 } }
    [void](Invoke-Discord POST "/interactions/$($interaction.id)/$($interaction.token)/callback" @{ type = 4; data = $data })
}

function Receive-Evenement($e) {
    switch ($e.t) {
        'READY' {
            $script:application = $e.d.application.id
            $script:essais = 0
            Write-Log "Connecté : $($e.d.user.username)"
            if (-not @($e.d.guilds | Where-Object { $_.id -eq $Serveur })) {
                Write-Host "`nLe bot n'est pas encore sur ton serveur. Ouvre ce lien pour l'inviter :" -ForegroundColor Yellow
                Write-Host "https://discord.com/oauth2/authorize?client_id=$application&scope=bot+applications.commands&permissions=0`n" -ForegroundColor Cyan
            }
        }
        'GUILD_CREATE' {
            if ($e.d.id -ne $Serveur) { return }
            [void](Invoke-Discord PUT "/applications/$application/guilds/$Serveur/commands" @(
                    @{ name = 'stats'; description = 'Nombre de membres et de personnes en ligne'; type = 1 }))
            $script:prochainStatut = [DateTime]::UtcNow
        }
        'GUILD_DELETE' { if ($e.d.id -eq $Serveur) { $script:prochainStatut = [DateTime]::MaxValue; Write-Log 'Le serveur est indisponible, ou le bot en a été retiré.' } }
        'INTERACTION_CREATE' { if ($e.d.type -eq 2 -and $e.d.data.name -eq 'stats') { Send-Stats $e.d; Write-Log 'Réponse à /stats' } }
    }
}

# Une connexion, jusqu'à ce qu'elle se coupe. Une seule boucle : lire, garder le contact, mettre à jour.
function Start-Session {
    $script:socket = New-Object Net.WebSockets.ClientWebSocket
    $script:prochainStatut = [DateTime]::MaxValue
    $aucun = [Threading.CancellationToken]::None
    $adresse = (Invoke-Discord GET '/gateway/bot').url
    if (-not $socket.ConnectAsync([Uri]"$adresse/?v=10&encoding=json", $aucun).Wait(15000)) { throw 'Connexion trop longue.' }
    $tampon = New-Object byte[] 16384
    $memoire = New-Object IO.MemoryStream
    $lecture = $null; $numero = $null; $confirme = $true; $battement = [DateTime]::MaxValue; $intervalle = 41250
    while ($true) {
        if (-not $lecture) { $lecture = $socket.ReceiveAsync([ArraySegment[byte]]::new($tampon), $aucun) }
        $recu = $lecture.Wait(500)
        $maintenant = [DateTime]::UtcNow
        if ($maintenant -ge $battement) {
            if (-not $confirme) { throw 'Discord ne répond plus.' }
            Send-Passerelle @{ op = 1; d = $numero }
            $confirme = $false; $battement = $maintenant.AddMilliseconds($intervalle)
        }
        if ($maintenant -ge $prochainStatut) {
            $script:prochainStatut = $maintenant.AddMinutes($Minutes)
            try { Update-Statut } catch { Write-Log "Relevé manqué : $($_.Exception.Message)" }
        }
        if (-not $recu) { continue }
        $morceau = $lecture.Result; $lecture = $null
        if ($morceau.MessageType -eq 'Close') {
            $code = [int]$socket.CloseStatus
            if ($code -eq 4004) { $script:arret = 'Le jeton est refusé.' }
            throw "Connexion fermée par Discord (code $code)."
        }
        $memoire.Write($tampon, 0, $morceau.Count)
        if (-not $morceau.EndOfMessage) { continue }
        $m = [Text.Encoding]::UTF8.GetString($memoire.ToArray()) | ConvertFrom-Json
        $memoire.SetLength(0)
        if ($null -ne $m.s) { $numero = $m.s }
        switch ($m.op) {
            0 { try { Receive-Evenement $m } catch { Write-Log "Erreur sur $($m.t) : $($_.Exception.Message)" } }
            1 { Send-Passerelle @{ op = 1; d = $numero } }
            7 { throw 'Discord demande une reconnexion.' }
            9 { throw 'Session expirée.' }
            10 {
                $intervalle = $m.d.heartbeat_interval
                $battement = $maintenant.AddMilliseconds($intervalle * (Get-Random -Minimum 0.1 -Maximum 1.0))
                # intents = 1 : seulement la liste des serveurs. Aucun message ni profil n'est lu.
                Send-Passerelle @{ op = 2; d = @{ token = $jeton; intents = 1; properties = @{ os = 'windows'; browser = 'ddchill'; device = 'ddchill' } } }
            }
            11 { $confirme = $true }
        }
    }
}

# Un seul bot à la fois sur ce PC.
$verrou = New-Object Threading.Mutex($false, 'DDChillBot')
try { $libre = $verrou.WaitOne(0) } catch [Threading.AbandonedMutexException] { $libre = $true }
if (-not $libre) { Write-Host 'Le bot tourne déjà.' -ForegroundColor Yellow; exit 0 }

$jeton = Get-Jeton
$essais = 0; $arret = $null; $application = $null; $socket = $null
Write-Log 'Démarrage. Laisse cette fenêtre ouverte : la fermer arrête le bot.'
while ($true) {
    try { Start-Session }
    catch {
        $erreur = $_.Exception.GetBaseException()
        if ($erreur -is [Net.WebException] -and $erreur.Response -and [int]$erreur.Response.StatusCode -eq 401) { $arret = 'Le jeton est refusé.' }
        Write-Log $erreur.Message
    }
    finally { if ($socket) { $socket.Dispose() } }
    if ($arret) {
        Remove-Item $fichierJeton -ErrorAction Ignore
        Write-Host "$arret Relance le bot et colle un jeton valide." -ForegroundColor Red
        exit 1
    }
    $essais++
    $pause = [Math]::Min(300, 5 * [Math]::Pow(2, [Math]::Min($essais, 6)))
    Write-Log "Nouvel essai dans $pause secondes."
    Start-Sleep -Seconds $pause
}
