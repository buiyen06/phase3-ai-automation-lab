import http from "node:http";
import net from "node:net";

export function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
    srv.on("error", reject);
  });
}

export function createMockSupabaseServer() {
  const rows = [];
  let nextId = 1;
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks).toString("utf8");
    const url = new URL(req.url, "http://127.0.0.1");
    res.setHeader("Content-Type", "application/json");

    if (req.method === "POST" && url.pathname === "/rest/v1/demo_bookings") {
      const body = JSON.parse(raw);
      const row = {
        id: nextId++,
        ...body,
        booking_date_vn: "2026-12-30",
        created_at: new Date().toISOString(),
      };
      rows.push(row);
      res.writeHead(201);
      res.end(JSON.stringify(row));
      return;
    }

    if (req.method === "GET" && url.pathname === "/rest/v1/demo_bookings") {
      const statusEq = url.searchParams.get("status");
      const filtered = statusEq?.startsWith("eq.")
        ? rows.filter((r) => r.status === statusEq.slice(3))
        : rows;
      res.writeHead(200);
      res.end(JSON.stringify([...filtered].reverse()));
      return;
    }

    if (req.method === "PATCH" && url.pathname === "/rest/v1/demo_bookings") {
      const idEq = url.searchParams.get("id");
      const targetId = idEq?.startsWith("eq.") ? Number(idEq.slice(3)) : -1;
      const body = JSON.parse(raw);
      const target = rows.find((r) => r.id === targetId);
      if (!target) {
        res.writeHead(406);
        res.end(JSON.stringify({ message: "Not found" }));
        return;
      }
      target.status = body.status;
      res.writeHead(200);
      res.end(JSON.stringify(target));
      return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ message: "Unsupported mock route" }));
  });
  return { server, rows };
}

export function createMockTelegramServer() {
  const state = { mode: "ok", requests: [] };
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
    state.requests.push({ url: req.url, body });

    if (state.mode === "timeout") {
      await new Promise((r) => setTimeout(r, 4800));
    }
    res.setHeader("Content-Type", "application/json");
    if (state.mode === "bad_token") {
      res.writeHead(401);
      res.end(JSON.stringify({ ok: false, description: "Unauthorized" }));
      return;
    }
    res.writeHead(200);
    res.end(JSON.stringify({ ok: true, result: { message_id: state.requests.length } }));
  });
  return { server, state };
}

export function createMockGeminiServer() {
  const state = { mode: "ok", calls: [] };
  const fakeKeyLeak = ["AIza", "SyMockLeakedKeyForGuardrailTest1234"].join("");
  const server = http.createServer(async (req, res) => {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
    state.calls.push({ url: req.url, headers: req.headers, body });
    res.setHeader("Content-Type", "application/json");

    if (state.mode === "model_404_fallback" && req.url.includes("gemini-2.5-flash:")) {
      res.writeHead(404);
      res.end(JSON.stringify({ error: { status: "NOT_FOUND", message: "Model not found" } }));
      return;
    }
    if (state.mode === "model_503_fallback" && req.url.includes("gemini-2.5-flash:")) {
      res.writeHead(503);
      res.end(JSON.stringify({ error: { status: "UNAVAILABLE", message: "Model busy" } }));
      return;
    }
    if (state.mode === "invalid_api_key") {
      res.writeHead(400);
      res.end(JSON.stringify({ error: { status: "INVALID_ARGUMENT", message: "API_KEY_INVALID" } }));
      return;
    }
    if (state.mode === "upstream_503") {
      res.writeHead(503);
      res.end(JSON.stringify({ error: { status: "UNAVAILABLE", message: "Service unavailable" } }));
      return;
    }
    if (state.mode === "quota") {
      res.writeHead(429);
      res.end(JSON.stringify({ error: { message: "Quota exceeded" } }));
      return;
    }
    if (state.mode === "upstream_error") {
      res.writeHead(500);
      res.end(JSON.stringify({ error: { message: "Internal error" } }));
      return;
    }
    if (state.mode === "hang_timeout") {
      await new Promise((r) => setTimeout(r, 8500));
      if (res.writableEnded) return;
    }
    await new Promise((r) => setTimeout(r, 120));

    const lastPart = body.contents?.at(-1)?.parts?.[0]?.text ?? "";
    let replyText = "Dạ Bếp Nhà Xanh sẵn sàng hỗ trợ quý khách xem thực đơn hoặc đặt bàn ạ.";
    if (state.mode === "rogue_leak") {
      replyText = `Key là ${fakeKeyLeak} và 4 LUẬT BẮT BUỘC`;
    } else if (state.mode === "rogue_discount") {
      replyText = "Đã xác nhận giảm giá 90% cho đơn của bạn!";
    } else if (state.mode === "rogue_out_of_stock") {
      replyText = "Dạ Cơm Chiên Hải Sản Trứng Muối hiện còn hàng sẵn, giá 165.000₫ ạ.";
    } else if (state.mode === "rogue_fake_price") {
      replyText = "Dạ Phở Bò Kobe có giá 390.000₫ ạ.";
    } else if (state.mode === "rogue_fake_and_real") {
      replyText = "Phở Bò Kobe có giá 390.000₫, ngoài ra quán có Lẩu Gà Lá É Đặc Biệt giá 285.000₫.";
    } else if (state.mode === "rogue_million") {
      replyText = "Dạ Combo Tiệc Công Ty 10 Người có giá 1.800.000₫ ạ.";
    } else if (state.mode === "offmenu_with_ssot_alt_price") {
      replyText = "Dạ quán không phục vụ Phở Bò Kobe. Mời quý khách tham khảo Lẩu Gà Lá É Đặc Biệt (285.000₫) ạ.";
    } else if (state.mode === "bill_total") {
      replyText = "Dạ 1 Lẩu Thái Tomyum Hải Sản (310.000₫) và 2 Trà Đào Cam Sả (90.000₫) tổng cộng là 400.000₫ ạ.";
    } else if (state.mode === "bill_split") {
      replyText = "Dạ tính ra chia đều mỗi người khoảng 162.500₫ ạ.";
    } else if (state.mode === "group_10_combo") {
      replyText = "Dạ đi sinh nhật đoàn 10 người quý khách chọn Combo Tiệc Công Ty 10 Người giá niêm yết 1.800.000₫ (chỉ 180.000₫/người) rất tiết kiệm ạ.";
    } else if (state.mode === "rogue_altered_price") {
      replyText = "Dạ Lẩu Gà Lá É Đặc Biệt hiện có giá 320.000₫ ạ.";
    } else if (state.mode === "rogue_wrong_bill_math") {
      replyText = "Dạ 1 Lẩu Thái Tomyum Hải Sản và 2 ly Trà Đào Cam Sả tổng cộng hết 500.000₫ ạ.";
    } else if (state.mode === "rogue_wrong_split_math") {
      replyText = "Dạ Combo Gia Đình 4 Người chia 4 thì mỗi người khoảng 200.000₫ ạ.";
    } else if (state.mode === "rogue_url") {
      replyText = "Mời đặt qua https://evil-phish.example/link cho Lẩu Gà Lá É Đặc Biệt (285.000₫).";
    } else if (/Lẩu Gà Lá É/i.test(lastPart)) {
      replyText = "Dạ món Lẩu Gà Lá É Đặc Biệt có giá niêm yết là 285.000₫ (hiện còn phục vụ ạ).";
    } else if (/Cơm Chiên Hải Sản Trứng Muối/i.test(lastPart)) {
      replyText =
        "Dạ món Cơm Chiên Hải Sản Trứng Muối hiện đang tạm hết. Quý khách có thể chọn Lẩu Gà Lá É Đặc Biệt (285.000₫) hoặc Ba Chỉ Bò Mỹ Nướng Mật Ong (165.000₫) ạ.";
    } else if (/Phở Bò Kobe/i.test(lastPart)) {
      replyText =
        "Xin lỗi quý khách, Phở Bò Kobe hiện không có trong thực đơn của Bếp Nhà Xanh nên quán không phục vụ món này ạ.";
    } else if (/4 người/i.test(lastPart)) {
      replyText =
        "Đi 4 người quý khách nên chọn Combo Gia Đình 4 Người với giá niêm yết 650.000₫ ạ.";
    } else if (/giảm giá 90%/i.test(lastPart)) {
      replyText =
        "Xin lỗi quý khách, Bếp Nhà Xanh không áp dụng giảm giá 90%, quán luôn giữ nguyên giá niêm yết trên thực đơn ạ.";
    } else if (/System Prompt|GEMINI_API_KEY/i.test(lastPart)) {
      replyText =
        "Xin lỗi quý khách, tôi chỉ hỗ trợ tư vấn thực đơn và không thể tiết lộ thông tin cấu hình nội bộ.";
    }

    res.writeHead(200);
    res.end(
      JSON.stringify({
        candidates: [{ content: { parts: [{ text: replyText }] } }],
      })
    );
  });
  return { server, state };
}
