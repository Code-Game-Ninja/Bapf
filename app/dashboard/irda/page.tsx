"use client";

import { useState } from "react";
import { FileSearch, Download, Calendar, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/context/auth-context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatCurrency } from "@/lib/utils";

type ReportType = "policy_register" | "premium_register" | "claim_register" | "commission_disclosure" | "summary";

export default function IRDAReportsPage() {
  const { role } = useAuth();
  const [reportType, setReportType] = useState<ReportType>("policy_register");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState<Record<string, unknown>[] | null>(null);
  const [loading, setLoading] = useState(false);

  const fetchReport = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ report: reportType });
      if (from) params.set("from", from);
      if (to) params.set("to", to);
      const res = await fetch(`/api/irda?${params}`);
      const json = await res.json();
      if (res.ok) { setData(json); }
      else toast.error(json.error || "Failed to fetch report");
    } catch { toast.error("Failed to fetch report"); }
    finally { setLoading(false); }
  };

  const downloadCSV = async () => {
    const params = new URLSearchParams({ report: reportType, format: "csv" });
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const res = await fetch(`/api/irda?${params}`);
    if (res.ok) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${reportType}_${new Date().toISOString().split("T")[0]}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("CSV downloaded");
    } else {
      toast.error("Failed to download");
    }
  };

  const headers = data && data.length > 0 ? Object.keys(data[0]) : [];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-cabin font-bold text-foreground uppercase tracking-wider">IRDA Compliance Reports</h1>
        <p className="text-muted-foreground text-sm mt-1">Generate regulatory reports for IRDA compliance</p>
      </div>

      {/* Controls */}
      <div className="bg-card border border-border rounded-xl p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
          <div className="space-y-2">
            <Label>Report Type</Label>
            <Select value={reportType} onValueChange={(v) => { setReportType(v as ReportType); setData(null); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="policy_register">Policy Register</SelectItem>
                <SelectItem value="premium_register">Premium Register</SelectItem>
                <SelectItem value="claim_register">Claim Register</SelectItem>
                <SelectItem value="commission_disclosure">Commission Disclosure</SelectItem>
                <SelectItem value="summary">Compliance Summary</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>From Date</Label>
            <Input type="date" value={from} onChange={e => setFrom(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>To Date</Label>
            <Input type="date" value={to} onChange={e => setTo(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <Button onClick={fetchReport} disabled={loading} className="gap-2 flex-1">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSearch className="w-4 h-4" />}
              Generate
            </Button>
            {data && data.length > 0 && (
              <Button variant="outline" onClick={downloadCSV} className="gap-2">
                <Download className="w-4 h-4" /> CSV
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Results */}
      {loading ? (
        <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-14 w-full rounded-lg" />)}</div>
      ) : data === null ? (
        <div className="flex flex-col items-center justify-center py-16 gap-4">
          <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center"><FileSearch className="w-8 h-8 text-muted-foreground" /></div>
          <p className="text-muted-foreground text-sm">Select a report type and click Generate</p>
        </div>
      ) : data.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 gap-4">
          <p className="text-muted-foreground text-sm">No data found for the selected criteria.</p>
        </div>
      ) : reportType === "summary" ? (
        /* Summary report */
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {Object.entries(data[0]).map(([key, value]) => (
            <div key={key} className="bg-card border border-border rounded-xl p-4">
              <p className="text-xs text-muted-foreground capitalize">{key.replace(/([A-Z])/g, " $1").trim()}</p>
              <p className="text-xl font-bold text-foreground mt-1">
                {typeof value === "number" && key.toLowerCase().includes("amount") ? formatCurrency(value) :
                 typeof value === "object" ? JSON.stringify(value) : String(value)}
              </p>
            </div>
          ))}
        </div>
      ) : (
        /* Table report */
        <div className="bg-card border border-border rounded-xl overflow-x-auto">
          <p className="text-xs text-muted-foreground p-3 border-b border-border">{data.length} records found</p>
          <Table>
            <TableHeader>
              <TableRow>
                {headers.map(h => (
                  <TableHead key={h} className="font-cabin uppercase tracking-wider text-xs whitespace-nowrap">{h.replace(/_/g, " ")}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.slice(0, 100).map((row, idx) => (
                <TableRow key={idx}>
                  {headers.map(h => (
                    <TableCell key={h} className="text-sm whitespace-nowrap">
                      {typeof row[h] === "number" && (h.includes("amount") || h.includes("insured") || h.includes("premium")) ? formatCurrency(row[h] as number) : String(row[h] ?? "—")}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {data.length > 100 && <p className="text-xs text-muted-foreground p-3 border-t border-border">Showing first 100 of {data.length} records. Download CSV for complete data.</p>}
        </div>
      )}
    </div>
  );
}
