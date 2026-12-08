# ONDA — Il mondo, da ascoltare

Sito italiano full-stack per la rassegna audio, creato con React, Vinext e Cloudflare D1. Progetto Sites: `appgprj_6b13d421270c81919bfa979ebb3ac1f6`.

## Design Pulse

Navigazione compatta a icone, area di ascolto ad alto contrasto, accento `#d9ff65`, raggio di riferimento 19 px e player flottante. Layout verificato da 320 a 1440 px, con supporto per aspetto scuro e movimento ridotto. Account, libreria, feed e integrazione Stripe mantengono il comportamento esistente.

## Funzioni disponibili

- Rassegna dei titoli dei feed RSS di ANSA, Rai News, Corriere della Sera, la Repubblica, Il Sole 24 Ore e Il Post. Le fonti possono essere indisponibili o avere un feed non aggiornato: lo stato è visibile e le pubblicazioni conservano la data originale.
- Filtro per data odierna (Europe/Rome), fonte, argomento e ricerca. Se nessuna fonte ha notizie odierne, il sito mostra esplicitamente le ultime disponibili. L'ordine è cronologico, la classificazione degli argomenti è automatica.
- Lanci audio gratuiti dei titoli e lettura integrale dei testi personali con ONDA Plus a 2,99 EUR/mese. La guida ONDA è originale e permette di provare la seconda modalità senza account.
- Player con scaletta, pausa, traccia successiva/precedente, posizione e salti approssimativi di 15 secondi, volume, velocità e voci italiane del browser. Durate stimate. ONDA Radio usa la sintesi vocale OpenAI per i titoli pubblici; le voci del dispositivo restano disponibili.
- Autenticazione ChatGPT gestita da Sites; registrazione del profilo, salvataggi e testi privati persistenti in D1. Limite 100 notizie salvate e 100 testi personali; ogni testo contiene 80–50.000 caratteri. Tutte le operazioni private verificano l'identità sul server.
- Integrazione server Stripe Checkout per abbonamento mensile EUR, raccolta indirizzo di fatturazione e identificativo fiscale, gestione tramite Customer Portal, verifica HMAC dei webhook, riconciliazione dello stato da Stripe dopo il ritorno. I numeri della carta e il CVC non transitano nel database ONDA.

## Avvio locale

Node >=22.13 (qui è stato usato `/opt/homebrew/opt/node/bin/node`).

```sh
npm run install:ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_hot_silverclaw.sql
npm run dev -- --hostname 127.0.0.1 --port 5173
```

La migrazione va applicata una sola volta sul database locale. Il preview locale supporta l'accesso simulato tramite `/signin-with-chatgpt?return_to=/`; produzione usa esclusivamente l'identità verificata da Sites. Il database locale e quello pubblicato sono separati.

## Attivazione pagamenti

Configurare nei segreti Sites i nomi documentati in `.env.example`, senza inserire credenziali nel codice:

- `STRIPE_MODE=test`: collaudo privato, senza addebiti reali. Per passare agli incassi serve una scelta esplicita di `live`.
- `STRIPE_SECRET_KEY`: chiave `sk_test_` o `rk_test_` della sandbox selezionata; mai inserirla in chat o nel repository.
- `STRIPE_PRICE_ID`: un prezzo attivo ricorrente mensile in EUR. Il sito legge il prezzo effettivo da Stripe e non inventa un importo.
- `STRIPE_PORTAL_CONFIGURATION_ID`: configurazione del Customer Portal con carta, fatture e annullamento a fine periodo.
- `STRIPE_WEBHOOK_SECRET`: firma per `/api/stripe/webhook`, obbligatoria per gli incassi reali; il collaudo privato usa la riconciliazione autenticata.
- `OPERATOR_NAME` e `OPERATOR_EMAIL`: dati del gestore, da completare assieme all'informativa di servizio prima dell'apertura al pubblico.

Con la configurazione incompleta, il sito disabilita gli abbonamenti e non raccoglie dati di carta. Configurare il Customer Portal in Stripe per gestione del metodo di pagamento e cancellazione. Eventi gestiti: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`.

La pubblicazione iniziale è privata. I webhook esterni non possono attraversare l'accesso privato di Sites: prima dell'attivazione commerciale va definito l'accesso pubblico del sito. La pagina account riconcilia comunque lo stato interrogando Stripe con l'identità autenticata. Non considerare il solo parametro `checkout=success` come prova di pagamento. Testare checkout, rinnovi, pagamenti falliti e cancellazione in Stripe test prima dell'utilizzo reale.

Il piano approvato è ONDA Plus a 2,99 EUR/mese. I titoli restano gratuiti; i testi integrali della libreria vengono restituiti dal server solo con abbonamento attivo o in prova. La guida ONDA resta gratuita. I checkout aperti vengono riutilizzati fino alla loro effettiva scadenza; i tentativi interrotti sono ripetuti con la stessa chiave di idempotenza e gli stessi parametri. La modalità di collaudo non abilita automaticamente gli incassi reali.

La sandbox selezionata è `Sandbox di Gianluca Orlando` (`acct_1TdnEQK3ELX3fTbm`). Prodotto test `onda_plus_appgprj_6b13d421270c81919bfa979ebb3ac1f6_test`, tariffa `price_1UjcnpK3ELX3fTbmbxKhGuuF`, portale `bpc_1UjcoAK3ELX3fTbmjsxibkIO`. Il calcolo automatico delle imposte è disattivato nel collaudo, come richiesto. Le impostazioni fiscali reali restano da definire prima degli incassi.

## Fonti e lettura integrale

I feed pubblici non sono accordi di partnership né licenze per riprodurre commercialmente gli articoli. ONDA legge solo i titoli nei lanci e rinvia alle pagine degli editori. Non scarica pagine protette e non aggira paywall. La lettura completa degli articoli delle testate richiede contenuti e autorizzazioni appropriate; attualmente è disponibile per testi personali autorizzati e guida originale. I testi personali non vengono inviati a un generatore AI. Le voci del browser possono essere locali o fornite dal sistema; disponibilità, eventuale elaborazione remota e ascolto a schermo bloccato dipendono dal dispositivo.

Riferimenti verificati durante l'implementazione:
- [RSS ANSA](https://www.ansa.it/sito/static/ansa_rss.html)
- [RSS Rai News](https://www.rainews.it/rss)
- [Stripe Checkout](https://docs.stripe.com/api/checkout/sessions/create)
- [Firma webhook Stripe](https://docs.stripe.com/events/manage-webhook-endpoints#signature-errors)

## Verifiche

Compilazione produzione, TypeScript, preview desktop e mobile, registrazione locale, persistenza testi e salvataggi, avvio SpeechSynthesis con voci italiane, assenza di overflow orizzontale a 390 px, accesso anonimo negato alla libreria, richieste da origini diverse negate, pagamenti senza segreti disabilitati e webhook non firmati rifiutati. I pagamenti reali non vengono eseguiti durante questo collaudo. Gli 8 test in `tests/billing.test.mjs` coprono isolamento test/live, tariffa approvata, autorizzazioni, stati insoluti/annullati, firma dei webhook e ripetizione idempotente. Il test di pagamento completo richiede la chiave API della sandbox e va completato prima di dichiarare attivo il checkout.

## Accessi social

Google, Apple, Facebook e TikTok sono predisposti tramite Auth.js; i provider si abilitano solo con configurazione completa sul server. I profili esistenti e l’accesso privato di Sites sono preservati. Instagram non viene proposto come login per account personali. Setup e callback in [docs/social-login.md](docs/social-login.md).

## Voce radio naturale

ONDA Radio usa una voce IA italiana in stile notiziario per i titoli pubblici e la guida originale. Il proprietario ha autorizzato anche la voce radio per i propri testi privati; l’accesso è verificato sul server per account, proprietà del record e piano di lettura. Configurazione, comportamento del lettore e collaudi in [docs/radio-voice.md](docs/radio-voice.md).
