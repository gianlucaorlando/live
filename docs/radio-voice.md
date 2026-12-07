# Voce ONDA Radio

La rassegna dei titoli pubblici usa una voce italiana generata con IA in stile notiziario: tono caldo, chiaro e sobrio, con pause alla punteggiatura. Il modello è `gpt-realtime-2.1-mini`, voce `cedar`, tramite Realtime API sul server Cloudflare. Non usa i modelli Speech API in dismissione a gennaio 2027.

## Stato e privacy

Sono abilitati i titoli dei feed, la guida originale ONDA e l’anteprima. I testi della libreria privata sono esclusi sul server prima di qualunque lettura o invio al provider e continuano a usare la sintesi del dispositivo. L’eventuale invio di testi personali richiede un consenso specifico separato.

Le richieste audio richiedono identità autenticata e origine corrispondente al sito. Il testo da leggere viene risolto sul server: un parametro `text` fornito dal browser non viene utilizzato. La chiave OpenAI è un segreto server e non viene inviata al browser. Il provider riceve soltanto il testo pubblico da leggere e un identificativo di sicurezza ottenuto dall’hash dell’ID utente, senza email o nome del profilo.

## Configurazione

Impostare tramite i segreti Sites `OPENAI_API_KEY` e `ONDA_RADIO_ENABLED=true`. La chiave locale approvata dall’utente rimane nel file escluso da Git; non va copiata nel sorgente, negli archivi di pubblicazione o in GitHub.

## Lettore

ONDA Radio è la scelta iniziale; le preferenze precedenti della voce del dispositivo restano disponibili. Il lettore conserva pausa, ripresa, salti approssimativi di 15 secondi, volume e velocità. Le letture sono suddivise alla fine delle frasi entro 1.600 caratteri; la frase successiva e la notizia successiva vengono precaricate quando consentito. La pausa fra due articoli resta di due secondi e può essere sospesa con Pausa.

L’anteprima riusa un campione originale generato con lo stesso modello e la stessa voce, senza nuove richieste al provider. L’anteprima interrompe la rassegna e la lascia in pausa. Il browser conserva in memoria fino a 10 MiB di audio; il server usa una cache volatile di massimo 12 MiB e un’ora. I limiti per isolamento di runtime sono 2 generazioni simultanee e 18 al minuto per utente. Non sono limiti di spesa giornalieri garantiti: l’API billing resta gestita nel progetto OpenAI.

Se la voce radio fallisce, il player indica il problema e può proseguire con una voce del dispositivo; gli errori di autenticazione e autorizzazione non attivano questa sostituzione. Se il browser richiede un secondo gesto per avviare audio asincrono, l’audio resta pronto e viene richiesto di premere nuovamente Play.

## Verifiche

Campione reale generato con chiave autorizzata; disponibilità del modello verificata. Test automatici coprono risoluzione dei titoli, rifiuto dei testi privati, framing WAV, completamento e annullamento della generazione, pause durante il caricamento, cambio traccia, riuso dell’audio e restrizioni autoplay. I test di controlli nel browser possono usare un audio pubblico di prova senza contattare nuovamente OpenAI.

## Riferimenti

- [Realtime conversations](https://developers.openai.com/api/docs/guides/realtime-conversations)
- [Realtime WebSockets](https://developers.openai.com/api/docs/guides/voice-websockets?api=realtime)
- [Modello GPT-Realtime-2.1 mini](https://developers.openai.com/api/docs/models/gpt-realtime-2.1-mini)
- [Dismissioni dei precedenti modelli TTS](https://developers.openai.com/api/docs/deprecations)
