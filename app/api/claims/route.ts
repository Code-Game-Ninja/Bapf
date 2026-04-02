import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  try {
    const supabase = await createServiceClient();
    const { searchParams } = new URL(req.url);
    let query = supabase.from("claims").select("*").order("created_at", { ascending: false });

    const status = searchParams.get("status");
    const claim_type = searchParams.get("claim_type");
    const search = searchParams.get("search");

    if (status) query = query.eq("status", status);
    if (claim_type) query = query.eq("claim_type", claim_type);
    if (search) query = query.or(`customer_name.ilike.%${search}%,claim_number.ilike.%${search}%`);

    const { data, error } = await query;
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createServiceClient();
    const body = await req.json();
    const { data, error } = await (supabase.from("claims") as any).insert(body).select().single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(data, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
