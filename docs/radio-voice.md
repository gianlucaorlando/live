# Voce ONDA Radio

La rassegna dei titoli pubblici usa una voce italiana generata con IA in stile notiziario: tono caldo, chiaro e sobrio, con pause alla punteggiatura. Il modello è `gpt-realtime-2.1-mini`, voce femminile `marin` come scelta iniziale e voce classica `cedar` selezionabile, tramite Realtime API sul server Cloudflare. Non usa i modelli Speech API in dismissione a gennaio 2027.

## Stato e privacy

Sono abilitati i titoli dei feed, la guida originale ONDA e l’anteprima. Il proprietario ha autorizzato esplicitamente l’invio dei testi della propria libreria privata a OpenAI. Il consenso è configurato sul server per la sua identità ChatGPT verificata; non viene esteso automaticamente ad altre identità. Per i testi privati sono controllati consenso, diritto alla lettura e appartenenza del record all’utente autenticato prima di generare o recuperare audio dalla cache.

Le richieste audio richiedono identità autenticata e origine corrispondente al sito. Il testo da leggere viene risolto sul server: un parametro `text` fornito dal browser non viene utilizzato. La chiave OpenAI è un segreto server e non viene inviata al browser. Il provider riceve il testo da leggere, inclusi i testi privati solo per l’account autorizzato, e un identificativo di sicurezza ottenuto dall’hash dell’ID utente, senza email o nome del profilo.

## Configurazione

Impostare tramite i segreti Sites `OPENAI_API_KEY`, `ONDA_RADIO_ENABLED=true` e, per il consenso specifico già ricevuto, `ONDA_RADIO_PRIVATE_CONSENT_EMAIL`. Quest’ultimo valore server identifica l’account ChatGPT verificato del titolare e non deve essere ricavato da un parametro del client o da un indirizzo di contatto non verificato. La chiave locale approvata dall’utente rimane nel file escluso da Git; non va copiata nel sorgente, negli archivi di pubblicazione o in GitHub.

## Lettore

ONDA Radio · femminile è la scelta iniziale per chi usa il motore radio; la voce classica rimane selezionabile. La scelta viene conservata sul dispositivo, e la voce fa parte delle chiavi di cache del browser e del server per evitare il riuso della timbrica sbagliata. Sono accettate solo le due voci previste; le preferenze precedenti della voce del dispositivo restano disponibili. Il lettore conserva pausa, ripresa, salti approssimativi di 15 secondi, volume e velocità. Le letture sono suddivise alla fine delle frasi entro 1.600 caratteri; la frase successiva e la notizia successiva vengono precaricate quando consentito. La pausa fra due articoli resta di due secondi e può essere sospesa con Pausa.

Ogni anteprima riusa un campione originale generato con lo stesso modello e la voce selezionata, senza nuove richieste al provider. L’anteprima interrompe la rassegna e la lascia in pausa. Il browser conserva in memoria fino a 10 MiB di audio; il server usa una cache volatile di massimo 12 MiB e un’ora. I limiti per isolamento di runtime sono 2 generazioni simultanee e 18 al minuto per utente. Non sono limiti di spesa giornalieri garantiti: l’API billing resta gestita nel progetto OpenAI.

Se la voce radio fallisce, il player indica il problema e può proseguire con una voce del dispositivo; gli errori di autenticazione e autorizzazione non attivano questa sostituzione. Se il browser richiede un secondo gesto per avviare audio asincrono, l’audio resta pronto e viene richiesto di premere nuovamente Play.

## Verifiche

Campione reale generato con chiave autorizzata; disponibilità del modello verificata. Test automatici coprono risoluzione dei titoli, rifiuto delle richieste private senza consenso o senza diritto di lettura, isolamento della cache fra utenti, lettura completa di testi lunghi, framing WAV, completamento e annullamento della generazione, pause durante il caricamento, cambio traccia, riuso dell’audio e restrizioni autoplay. I test di controlli nel browser possono usare un audio pubblico di prova senza contattare nuovamente OpenAI.

## Riferimenti

- [Realtime conversations](https://developers.openai.com/api/docs/guides/realtime-conversations)
- [Realtime WebSockets](https://developers.openai.com/api/docs/guides/voice-websockets?api=realtime)
- [Modello GPT-Realtime-2.1 mini](https://developers.openai.com/api/docs/models/gpt-realtime-2.1-mini)
- [Dismissioni dei precedenti modelli TTS](https://developers.openai.com/api/docs/deprecations)

Il consenso è stato fornito esplicitamente dal proprietario in chat il giorno 8 dicembre 2026. Per interrompere l’invio durante l’ascolto si può selezionare una voce del dispositivo. Per revocare l’abilitazione dell’account va rimosso il valore server `ONDA_RADIO_PRIVATE_CONSENT_EMAIL` e pubblicata la nuova configurazione. Il consenso non autorizza la lettura di record appartenenti ad altri utenti e non sostituisce i controlli ONDA Plus della versione con abbonamenti.
