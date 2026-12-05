import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { icons:{icon:'/icon.svg'}, title:'ONDA — Il mondo, da ascoltare', description:'La tua rassegna stampa audio. I titoli delle principali testate, una voce, il tuo ritmo.' };
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="it"><body>{children}</body></html>}
