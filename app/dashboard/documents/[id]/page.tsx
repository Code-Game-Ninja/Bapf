"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/context/auth-context";
import { useDocument } from "@/lib/hooks/use-documents";
import { useStorageUrl } from "@/lib/hooks/use-storage-url";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  DocumentTypeBadge,
  FileTypeIcon,
  formatFileSize,
  DeleteDocButton,
  DocActions,
} from "@/components/documents/document-actions";
import {
  ArrowLeft,
  FileText,
  User,
  Link2,
  Calendar,
  HardDrive,
  Loader2,
} from "lucide-react";

// ---- Preview (isolated so its hook doesn't affect parent hook count) ----

function DocumentPreview({ filePath, fileName }: { filePath?: string; fileName: string }) {
  const { url: resolvedUrl, isLoading: urlLoading, error } = useStorageUrl(filePath);

  const isImage = /\.(jpg|jpeg|png|webp|gif|bmp|tiff)$/i.test(fileName);
  const hasFileUrl = Boolean(resolvedUrl);

  if (urlLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
        <FileText className="h-16 w-16 mb-4" />
        <p>File not available in storage</p>
        <p className="text-xs mt-1">The file may have been deleted or moved.</p>
      </div>
    );
  }

  if (isImage && hasFileUrl) {
    return (
      <div className="rounded-lg overflow-hidden border border-border-strong">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={resolvedUrl ?? undefined}
          alt={fileName}
          className="w-full h-auto max-h-[600px] object-contain bg-background"
        />
      </div>
    );
  }

  if (fileName.endsWith(".pdf") && hasFileUrl) {
    return (
      <div className="rounded-lg overflow-hidden border border-border-strong">
        <iframe
          src={resolvedUrl ?? undefined}
          className="w-full h-[600px] bg-white"
          title={fileName}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
      <FileText className="h-16 w-16 mb-4" />
      <p>Preview not available for this file type</p>
      {hasFileUrl && (
        <Button
          variant="outline"
          className="mt-4 border-border-strong text-foreground"
          asChild
        >
          <a href={resolvedUrl ?? undefined} target="_blank" rel="noopener noreferrer">
            Open in new tab
          </a>
        </Button>
      )}
    </div>
  );
}

export default function DocumentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { user: dbUser } = useAuth();
  const router = useRouter();
  const isAdminOrManager = dbUser?.role === "admin" || dbUser?.role === "manager";

  const { data: doc, isLoading } = useDocument(id);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!doc) {
    return (
      <div className="text-center py-20">
        <p className="text-muted-foreground">Document not found</p>
        <Button
          variant="ghost"
          className="mt-4 text-primary"
          onClick={() => router.push("/dashboard/documents")}
        >
          Back to Documents
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/dashboard/documents")}
          className="text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <FileTypeIcon fileName={doc.file_name} className="h-5 w-5" />
            <h1 className="text-2xl font-bold text-foreground font-[family-name:var(--font-cabin)] truncate">
              {doc.file_name}
            </h1>
          </div>
          <p className="text-muted-foreground text-sm mt-1">Document Details</p>
        </div>
        <DocumentTypeBadge type={doc.document_type} />
        <DocActions filePath={doc.file_path} />
        {isAdminOrManager && (
          <DeleteDocButton
            docId={doc.id}
            onDeleted={() => router.push("/dashboard/documents")}
          />
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Preview */}
        <div className="lg:col-span-2">
          <Card className="bg-card-elevated border-border-strong">
            <CardHeader className="pb-2">
              <CardTitle className="text-foreground text-lg">Preview</CardTitle>
            </CardHeader>
            <CardContent>
              <DocumentPreview filePath={doc.file_path} fileName={doc.file_name} />
            </CardContent>
          </Card>
        </div>

        {/* Info */}
        <div className="space-y-4">
          <Card className="bg-card-elevated border-border-strong">
            <CardHeader className="pb-3">
              <CardTitle className="text-foreground text-lg flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                File Info
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <InfoRow label="File Name" value={doc.file_name} />
              <InfoRow label="Type" value={doc.document_type} />
              <InfoRow label="Size" value={formatFileSize(doc.file_size)} />
              <InfoRow label="Storage Path" value={doc.file_path} mono />
            </CardContent>
          </Card>

          <Card className="bg-card-elevated border-border-strong">
            <CardHeader className="pb-3">
              <CardTitle className="text-foreground text-lg flex items-center gap-2">
                <Link2 className="h-5 w-5 text-primary" />
                Links
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <InfoRow
                label="Policy"
                value={doc.policy_id || "—"}
                link={
                  doc.policy_id
                    ? `/dashboard/policies/${doc.policy_id}`
                    : undefined
                }
              />
              <InfoRow
                label="Customer"
                value={doc.customer_id || "—"}
                link={
                  doc.customer_id
                    ? `/dashboard/customers/${doc.customer_id}`
                    : undefined
                }
              />
            </CardContent>
          </Card>

          <Card className="bg-card-elevated border-border-strong">
            <CardHeader className="pb-3">
              <CardTitle className="text-foreground text-lg flex items-center gap-2">
                <Calendar className="h-5 w-5 text-primary" />
                Metadata
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <InfoRow label="Uploaded By" value={doc.uploaded_by} />
              <InfoRow label="Record ID" value={doc.id} mono />
              {doc.createdAt && (
                <InfoRow
                  label="Created"
                  value={new Date(doc.createdAt).toLocaleString("en-IN")}
                />
              )}
              {doc.updatedAt && (
                <InfoRow
                  label="Updated"
                  value={new Date(doc.updatedAt).toLocaleString("en-IN")}
                />
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

// ---- Helper ----

function InfoRow({
  label,
  value,
  mono,
  link,
}: {
  label: string;
  value: string;
  mono?: boolean;
  link?: string;
}) {
  const router = useRouter();

  return (
    <div className="flex items-start justify-between gap-3">
      <span className="text-sm text-muted-foreground shrink-0">{label}</span>
      {link ? (
        <button
          className="text-sm text-primary hover:underline text-right truncate"
          onClick={() => router.push(link)}
        >
          {value}
        </button>
      ) : (
        <span
          className={`text-sm text-foreground text-right truncate ${
            mono ? "font-mono text-xs" : ""
          }`}
        >
          {value}
        </span>
      )}
    </div>
  );
}
