import { Building2, Calculator, ShieldCheck, FileText, Receipt, ChartNoAxesCombined, Landmark, Users, Repeat2, Handshake, CircleCheck, Sparkles } from 'lucide-react';
const icones = { building: Building2, calculator: Calculator, shield: ShieldCheck, file: FileText, receipt: Receipt, chart: ChartNoAxesCombined, landmark: Landmark, users: Users, repeat: Repeat2, hand: Handshake, choice: CircleCheck, spark: Sparkles };
export function IconeCatalogo({ nome }: {
    nome: string;
}) {
    const Icone = icones[nome as keyof typeof icones] ?? FileText;
    return <Icone aria-hidden="true" className="size-5 shrink-0"/>;
}
