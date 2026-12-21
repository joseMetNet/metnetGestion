import { removeDocument, serveDocument, uploadDocument } from "@/lib/server/finance-documents";

type Context = RouteContext<"/api/finance/statements/[id]/document">;

export async function GET(_request: Request, { params }: Context) {
  return serveDocument("statement", (await params).id);
}

export async function PUT(request: Request, { params }: Context) {
  return uploadDocument("statement", request, (await params).id);
}

export async function DELETE(_request: Request, { params }: Context) {
  return removeDocument("statement", (await params).id);
}
