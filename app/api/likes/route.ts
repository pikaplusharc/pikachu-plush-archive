import { neon } from "@neondatabase/serverless";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type LikeRow = {
  plush_id: string;
  like_count: number | string;
};

function getDatabase() {
  const databaseUrl = process.env.DATABASE_URL;
  return databaseUrl ? neon(databaseUrl) : null;
}

function databaseUnavailable() {
  return Response.json(
    { error: "DATABASE_URL이 설정되지 않았습니다." },
    { status: 503 },
  );
}

type Database = NonNullable<ReturnType<typeof getDatabase>>;

async function ensureLikesTable(sql: Database) {
  await sql`
    CREATE TABLE IF NOT EXISTS plush_likes (
      plush_id TEXT PRIMARY KEY NOT NULL,
      like_count INTEGER NOT NULL DEFAULT 0,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
}

export async function GET() {
  const sql = getDatabase();
  if (!sql) return databaseUnavailable();

  await ensureLikesTable(sql);
  const result = (await sql`
    SELECT plush_id, like_count
    FROM plush_likes
  `) as LikeRow[];

  const counts = Object.fromEntries(
    result.map((row) => [row.plush_id, Number(row.like_count)]),
  );

  return Response.json(
    { counts },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(request: Request) {
  const sql = getDatabase();
  if (!sql) return databaseUnavailable();

  const body = (await request.json()) as {
    plushId?: unknown;
    delta?: unknown;
  };
  const plushId = typeof body.plushId === "string" ? body.plushId.trim() : "";
  const delta = body.delta;

  if (
    !plushId ||
    plushId.length > 120 ||
    !/^[a-zA-Z0-9가-힣._-]+$/.test(plushId) ||
    (delta !== 1 && delta !== -1)
  ) {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  await ensureLikesTable(sql);

  let rows: LikeRow[];
  if (delta === 1) {
    rows = (await sql`
      INSERT INTO plush_likes (plush_id, like_count, updated_at)
      VALUES (${plushId}, 1, NOW())
      ON CONFLICT (plush_id) DO UPDATE SET
        like_count = plush_likes.like_count + 1,
        updated_at = NOW()
      RETURNING plush_id, like_count
    `) as LikeRow[];
  } else {
    rows = (await sql`
      INSERT INTO plush_likes (plush_id, like_count, updated_at)
      VALUES (${plushId}, 0, NOW())
      ON CONFLICT (plush_id) DO UPDATE SET
        like_count = GREATEST(plush_likes.like_count - 1, 0),
        updated_at = NOW()
      RETURNING plush_id, like_count
    `) as LikeRow[];
  }

  return Response.json(
    { count: Number(rows[0]?.like_count ?? 0) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
