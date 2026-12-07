import type {SocialEnv} from './app/lib/social-auth';
declare global { namespace Cloudflare { interface Env extends SocialEnv { DB?:D1Database; OPENAI_API_KEY?:string; ONDA_RADIO_ENABLED?:string; ONDA_RADIO_PRIVATE_CONSENT_EMAIL?:string; BUCKET?:R2Bucket; STRIPE_MODE?:string; STRIPE_PORTAL_CONFIGURATION_ID?:string; STRIPE_SECRET_KEY?:string; STRIPE_WEBHOOK_SECRET?:string; STRIPE_PRICE_ID?:string; OPERATOR_NAME?:string; OPERATOR_EMAIL?:string; } }
 }
