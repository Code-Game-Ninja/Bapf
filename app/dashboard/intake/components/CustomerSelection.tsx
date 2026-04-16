import { useState } from "react";
import { motion } from "framer-motion";
import { Search, UserPlus2, ArrowRight, Plus } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { customerService } from "@/lib/services";
import { Customer } from "@/lib/types";
import { cn } from "@/lib/utils";
import { pageTransition } from "@/lib/helpers/animations";

interface Props {
  onSelect: (customer: Customer | 'new') => void;
}

export function CustomerSelection({ onSelect }: Props) {
  const [search, setSearch] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [results, setResults] = useState<Customer[]>([]);

  const handleSearch = async (val: string) => {
    setSearch(val);
    if (val.length < 3) {
      setResults([]);
      return;
    }
    
    setIsSearching(true);
    try {
      const resp = await customerService.searchByNameOrPhone(val);
      setResults(resp);
    } catch (err) {
      console.error(err);
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <motion.div {...pageTransition} className="max-w-4xl mx-auto space-y-10">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-card/40 rounded-[2.5rem] border-2 border-border p-10 space-y-6 shadow-xl hover:border-primary/30 transition-all group">
          <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-all shadow-lg">
             <Search className="h-8 w-8" />
          </div>
          <div>
            <h3 className="text-2xl font-bold font-heading">Search Existing</h3>
            <p className="text-sm text-muted-foreground mt-1">Look up verified client profiles from master database.</p>
          </div>
          
          <div className="relative pt-4">
             <Search className={cn(
               "absolute left-4 top-[2.1rem] h-5 w-5 transition-colors",
               isSearching ? "text-primary animate-pulse" : "text-muted-foreground"
             )} />
             <Input 
                placeholder="Name or Mobile Number..." 
                className="h-14 pl-12 rounded-2xl border-2 bg-background/50 font-bold focus:ring-primary/20 transition-all"
                value={search}
                onChange={e => handleSearch(e.target.value)}
             />
          </div>

          <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2">
             {results.map(cust => (
               <div 
                key={cust.id} 
                className="flex items-center justify-between p-4 rounded-2xl border border-border/50 bg-muted/20 hover:bg-card hover:border-primary/40 transition-all cursor-pointer group/item"
                onClick={() => onSelect(cust)}
               >
                 <div>
                    <p className="font-bold text-sm tracking-tight">{cust.name}</p>
                    <p className="text-[10px] text-muted-foreground font-medium">{cust.phone} • {cust.city}</p>
                 </div>
                 <ArrowRight className="h-4 w-4 text-muted-foreground opacity-30 group-hover/item:opacity-100 group-hover/item:translate-x-1 transition-all" />
               </div>
             ))}
             {search.length >= 3 && results.length === 0 && !isSearching && (
               <div className="text-center py-8 opacity-40">
                  <p className="text-xs font-black uppercase tracking-widest">No Records Found</p>
               </div>
             )}
          </div>
        </div>

        <div className="bg-card/40 rounded-[2.5rem] border-2 border-border p-10 space-y-8 shadow-xl hover:border-emerald-500/30 transition-all group">
           <div className="h-16 w-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-600 group-hover:bg-emerald-500 group-hover:text-white transition-all shadow-lg">
             <UserPlus2 className="h-8 w-8" />
          </div>
          <div>
            <h3 className="text-2xl font-bold font-heading">New Onboarding</h3>
            <p className="text-sm text-muted-foreground mt-1">Create a fresh individual or corporate profile with KYC.</p>
          </div>
          
          <div className="pt-4 h-full flex flex-col justify-end">
            <Button 
               variant="outline" 
               className="h-14 w-full rounded-2xl border-2 border-emerald-500/20 text-emerald-600 hover:bg-emerald-500 hover:text-white font-black uppercase tracking-widest text-xs transition-all"
               onClick={() => onSelect('new')}
            >
               Begin Onboarding <Plus className="ml-2 h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
