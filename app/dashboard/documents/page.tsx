"use client";

import { useState } from "react";
import { useAuth } from "@/lib/context/auth-context";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  UploadDialog,
  DocumentTypeBadge,
  FileTypeIcon,
  formatFileSize,
  DeleteDocButton,
  DocActions,
} from "@/components/documents/document-actions";
import {
  useDocuments,
  useDocumentStats,
} from "@/lib/hooks/use-documents";
import { DOCUMENT_TYPES } from "@/lib/validations/document";
import {
  FolderOpen,
  Search,
  HardDrive,
  FileText,
  Loader2,
  Eye,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

export default function DocumentsPage() {
  const { user: dbUser } = useAuth();
  const router = useRouter();
  const isAdminOrManager = dbUser?.role === "admin" || dbUser?.role === "manager";

  const { data: documents, isLoading } = useDocuments();
  const { data: stats } = useDocumentStats();

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;

  // Filter documents
  const filtered = (documents || []).filter((doc) => {
    const matchesSearch =
      !search ||
      doc.file_name.toLowerCase().includes(search.toLowerCase()) ||
      doc.document_type.toLowerCase().includes(search.toLowerCase()) ||
      (doc.policy_id || "").toLowerCase().includes(search.toLowerCase()) ||
      (doc.customer_id || "").toLowerCase().includes(search.toLowerCase());

    const matchesType =
      typeFilter === "all" || doc.document_type === typeFilter;

    return matchesSearch && matchesType;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (!dbUser) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground font-[family-name:var(--font-cabin)]">
            Documents
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Manage uploaded files and attachments
          </p>
        </div>
        <UploadDialog userId={dbUser.id} />
      </div>

      {/* Stats */}
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card className="bg-card-elevated border-border-strong">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <FileText className="h-4 w-4" />
                <span className="text-xs">Total Files</span>
              </div>
              <p className="text-2xl font-bold text-foreground mt-1">
                {stats.total}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-card-elevated border-border-strong">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <HardDrive className="h-4 w-4" />
                <span className="text-xs">Total Size</span>
              </div>
              <p className="text-2xl font-bold text-primary mt-1">
                {formatFileSize(stats.totalSize)}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-card-elevated border-border-strong">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <FolderOpen className="h-4 w-4" />
                <span className="text-xs">Types</span>
              </div>
              <p className="text-2xl font-bold text-foreground mt-1">
                {Object.keys(stats.byType).length}
              </p>
            </CardContent>
          </Card>
          <Card className="bg-card-elevated border-border-strong">
            <CardContent className="pt-4 pb-3 px-4">
              <div className="flex items-center gap-2 text-muted-foreground">
                <FileText className="h-4 w-4" />
                <span className="text-xs">Policy Docs</span>
              </div>
              <p className="text-2xl font-bold text-foreground mt-1">
                {stats.byType["policy_pdf"] || 0}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by name, type, policy, or customer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 bg-background border-border-strong text-foreground"
          />
        </div>
        <Select value={typeFilter} onValueChange={setTypeFilter}>
          <SelectTrigger className="w-[180px] bg-background border-border-strong text-foreground">
            <SelectValue placeholder="All Types" />
          </SelectTrigger>
          <SelectContent className="bg-card-elevated border-border-strong">
            <SelectItem value="all" className="text-foreground">
              All Types
            </SelectItem>
            {DOCUMENT_TYPES.map((dt) => (
              <SelectItem
                key={dt.value}
                value={dt.value}
                className="text-foreground"
              >
                {dt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Documents Table */}
      <Card className="bg-card-elevated border-border-strong">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : !filtered.length ? (
            <div className="text-center py-16">
              <FolderOpen className="h-12 w-12 text-border-strong mx-auto mb-3" />
              <p className="text-muted-foreground">No documents found</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-border-strong">
                    <TableHead className="text-muted-foreground">File</TableHead>
                    <TableHead className="text-muted-foreground">Type</TableHead>
                    <TableHead className="text-muted-foreground">Size</TableHead>
                    <TableHead className="text-muted-foreground">Linked To</TableHead>
                    <TableHead className="text-muted-foreground">Uploaded</TableHead>
                    <TableHead className="text-muted-foreground">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginated.map((doc) => (
                    <TableRow
                      key={doc.id}
                      className="border-border-strong hover:bg-background cursor-pointer"
                      onClick={() =>
                        router.push(`/dashboard/documents/${doc.id}`)
                      }
                    >
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <FileTypeIcon fileName={doc.file_name} />
                          <span className="text-foreground text-sm truncate max-w-[200px]">
                            {doc.file_name}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <DocumentTypeBadge type={doc.document_type} />
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {formatFileSize(doc.file_size)}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {doc.policy_id
                          ? `Policy`
                          : doc.customer_id
                            ? `Customer`
                            : "—"}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {doc.createdAt
                          ? doc.createdAt
                              .toDate()
                              .toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              })
                          : "—"}
                      </TableCell>
                      <TableCell
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center gap-0.5">
                          <DocActions filePath={doc.file_path} />
                          {isAdminOrManager && (
                            <DeleteDocButton docId={doc.id} />
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-muted-foreground"
                            aria-label="View document"
                            onClick={() =>
                              router.push(
                                `/dashboard/documents/${doc.id}`
                              )
                            }
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            Page {page} of {totalPages} ({filtered.length} documents)
          </p>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="border-border-strong text-foreground"
            >
              <ChevronLeft className="h-4 w-4 mr-1" /> Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="border-border-strong text-foreground"
            >
              Next <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
