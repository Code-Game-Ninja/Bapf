import { Users, Landmark, UserPlus, ShieldPlus, MoreHorizontal, User, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function CustomerRegistry() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
       {/* Nominees Section */}
       <Card className="rounded-[2rem] border-border/60 bg-card overflow-hidden shadow-sm">
          <CardHeader className="bg-muted/10 py-5">
             <CardTitle className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground flex items-center justify-between">
                <span className="flex items-center gap-2"><Users className="h-4 w-4 text-primary" /> Global Nominees</span>
                <Button variant="ghost" size="icon" className="h-6 w-6 rounded-full"><Plus className="h-3 w-3" /></Button>
             </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
             <RegistryItem 
               title="Saritha Devi" 
               subtitle="Spouse • 100% Share" 
               icon={UserPlus} 
               badge="Primary"
             />
             <RegistryItem 
               title="Rahul Singh" 
               subtitle="Son • Secondary" 
               inactive
             />
          </CardContent>
       </Card>

       {/* Banking Coordinates */}
       <Card className="rounded-[2rem] border-border/60 bg-card overflow-hidden shadow-sm">
          <CardHeader className="bg-muted/10 py-5">
             <CardTitle className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-2">
                <Landmark className="h-4 w-4 text-amber-500" /> Banking Setup
             </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
             <div className="p-4 rounded-2xl bg-muted/20 border border-border/60 space-y-2">
                <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">Default Disbursement</p>
                <p className="text-sm font-bold tracking-tight">HDFC BANK LTD</p>
                <div className="flex items-center justify-between">
                   <p className="text-xs font-mono text-foreground/70">**** 8821</p>
                   <p className="text-[10px] font-bold text-primary">IFSC: HDFC0001234</p>
                </div>
             </div>
             <p className="text-[9px] text-muted-foreground font-medium text-center">Verification status: <span className="text-emerald-500 font-bold">PENNY DROP SUCCESS</span></p>
          </CardContent>
       </Card>

       {/* References & Introducers */}
       <Card className="rounded-[2rem] border-border/60 bg-card overflow-hidden shadow-sm">
          <CardHeader className="bg-muted/10 py-5">
             <CardTitle className="text-[10px] font-black uppercase tracking-[0.2em] text-muted-foreground flex items-center gap-2">
                <ShieldPlus className="h-4 w-4 text-indigo-500" /> Referrer Stack
             </CardTitle>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
             <RegistryItem 
               title="Vikram Malhotra" 
               subtitle="Executive Referral" 
               icon={User} 
               color="text-indigo-500"
             />
             <div className="mt-4 p-4 rounded-2xl border border-dashed border-border/60 flex flex-col items-center justify-center text-center space-y-1">
                <p className="text-[10px] font-black uppercase text-muted-foreground/50">Lead Source</p>
                <p className="text-xs font-bold uppercase tracking-widest text-foreground/60">Walk-In Center #4</p>
             </div>
          </CardContent>
       </Card>
    </div>
  );
}

function RegistryItem({ title, subtitle, icon: Icon = Users, badge, inactive, color = "text-primary" }: any) {
  return (
    <div className={cn(
      "flex items-center justify-between p-3 rounded-xl border border-border/40 bg-muted/5",
      inactive && "opacity-50 grayscale"
    )}>
       <div className="flex items-center gap-3">
          <div className={cn("h-8 w-8 rounded-lg flex items-center justify-center bg-card shadow-sm border border-border/40", color)}>
             <Icon className="h-4 w-4" />
          </div>
          <div>
             <p className="text-xs font-bold leading-tight">{title}</p>
             <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">{subtitle}</p>
          </div>
       </div>
       {badge && (
         <Badge variant="outline" className="h-4 text-[8px] font-black uppercase text-primary border-primary/20 bg-primary/5">
            {badge}
         </Badge>
       )}
       {!badge && <MoreHorizontal className="h-3.5 w-3.5 text-muted-foreground/30" />}
    </div>
  );
}
