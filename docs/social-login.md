# Accessi social ONDA

L’accesso ChatGPT esistente resta disponibile. Il software integra Google, Apple, Facebook e TikTok tramite Auth.js Core 0.41.3. Per attivarli occorrono le rispettive applicazioni sviluppatore, l’approvazione dove richiesta e i relativi segreti. Finché mancano, i pulsanti mostrano “Da attivare” e non avviano un flusso OAuth incompleto.

## Stato della pubblicazione

Il sito resta privato, accessibile solo al proprietario secondo le impostazioni Sites. Questo controllo precede l’autenticazione applicativa: durante il collaudo il visitatore deve prima superare l’accesso privato di Sites. Non è stato aperto al pubblico. I ritorni OAuth reali, incluso il POST di Apple, vanno provati dopo la configurazione; le verifiche automatiche usano credenziali e risposte simulate.

## Configurazione

Configurare i valori sul server tramite i segreti Sites, mai nel codice frontend o nel manifest:

- `AUTH_URL`: `https://onda-notizie-audio.hiddenstat.chatgpt.site`
- `AUTH_SECRET`: chiave casuale di almeno 32 caratteri, persistente; cambiarla invalida le sessioni social.
- `AUTH_GOOGLE_ID` e `AUTH_GOOGLE_SECRET`: client OAuth per applicazione web Google.
- `AUTH_APPLE_ID` e `AUTH_APPLE_SECRET`: Services ID e client secret Apple firmato, da rinnovare prima della scadenza. Occorrono l’account sviluppatore e l’associazione con un App ID abilitato a Sign in with Apple.
- `AUTH_FACEBOOK_ID` e `AUTH_FACEBOOK_SECRET`: applicazione Meta con Facebook Login. Configurare anche informativa privacy, cancellazione dei dati e modalità di pubblicazione/revisione previste da Meta.
- `AUTH_TIKTOK_ID` e `AUTH_TIKTOK_SECRET`: Client Key e Client Secret del Login Kit. Richiedere solo `user.info.basic`; collaudare in sandbox, poi completare l’approvazione TikTok.
- `AUTH_SOCIAL_ENABLED=true`: abilita esclusivamente i provider che hanno entrambe le credenziali; impostarlo solo quando pronti al collaudo.

Non inserire segreti in chat. L’eventuale configurazione deve usare un canale locale o un gestore segreti protetto.

## Callback da registrare

| Provider | URL esatto |
| --- | --- |
| Google | `https://onda-notizie-audio.hiddenstat.chatgpt.site/api/auth/callback/google` |
| Apple | `https://onda-notizie-audio.hiddenstat.chatgpt.site/api/auth/callback/apple` |
| Facebook | `https://onda-notizie-audio.hiddenstat.chatgpt.site/api/auth/callback/facebook` |
| TikTok | `https://onda-notizie-audio.hiddenstat.chatgpt.site/api/auth/callback/tiktok` |

## Identità, dati e abbonamenti

Ogni coppia provider + identificativo stabile possiede un ID ONDA distinto. Non si uniscono account in base all’email. Un utente deve quindi usare lo stesso metodo per ritrovare libreria e abbonamento; gli account ChatGPT già esistenti conservano i loro dati e identificativi. L’unione verificata di account diversi è un’eventuale funzionalità futura, non viene simulata.

TikTok non condivide l’email. Dopo l’accesso viene richiesta una email di contatto nel profilo, senza presentarla come verificata dal provider e senza usarla per stabilire l’identità. Le comunicazioni Stripe usano questa email dopo la registrazione del profilo.

Le sessioni sono cookie HttpOnly/Secure cifrati con durata massima di sette giorni; le API verificano l’identità server-side. Auth.js gestisce CSRF, state, PKCE dove previsto e nonce OIDC. I token del provider non vengono esposti al browser o conservati nel profilo. Le operazioni sulla libreria mantengono le condizioni per l’utente autenticato. L’uscita social avviene con POST e token CSRF.

## Instagram

L’API Instagram Login attuale è rivolta agli account professionali (aziende e creator) per gestirne la presenza Instagram. Non viene usata come accesso generale per i lettori con account personali. Non si integra il vecchio Instagram Basic Display provider pur presente in alcune librerie. Per l’accesso consumer Meta è previsto Facebook Login.

## Fonti tecniche

- [Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect)
- [Apple: configurazione web](https://developer.apple.com/help/account/capabilities/configure-sign-in-with-apple-for-the-web)
- [Facebook: flusso manuale](https://developers.facebook.com/documentation/facebook-login/guides/advanced/manual-flow)
- [TikTok Login Kit Web](https://developers.tiktok.com/docs/en/login-kit-web)
- [Instagram API con Instagram Login](https://developers.facebook.com/documentation/instagram-platform/instagram-api-with-instagram-login)
- [Auth.js Core](https://authjs.dev/reference/core)
