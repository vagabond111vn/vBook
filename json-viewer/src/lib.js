var BASE = "https://json-viewer.local/doc/";
var MAX_DOCS = 15;
var GROUP = 20;

// Parser riêng thay cho JSON.parse: giữ nguyên số lớn và báo đúng dòng, cột bị lỗi.
// Nút: { t: loại, raw: văn bản gốc, v: chuỗi đã giải mã, c: [{ k, n }] }
function parseJson(s) {
    var i = 0;
    if (s.charCodeAt(0) === 0xFEFF) i = 1;

    function fail(msg, at) {
        var before = s.substring(0, at).split("\n");
        var near = s.substring(Math.max(0, at - 15), at + 15).replace(/\s+/g, " ");
        throw new Error("JSON lỗi ở dòng " + before.length + ", cột " + (before[before.length - 1].length + 1) + ": " + msg + ". Gần: " + near);
    }
    function ws() {
        while (i < s.length && " \t\r\n".indexOf(s.charAt(i)) !== -1) i++;
    }
    function str() {
        var start = i++;
        while (true) {
            if (i >= s.length) fail("chuỗi chưa đóng dấu \"", start);
            var ch = s.charAt(i);
            if (ch === '"') { i++; break; }
            if (s.charCodeAt(i) < 32) fail("chuỗi có ký tự xuống dòng hoặc tab chưa escape", i);
            if (ch === "\\") {
                if (!/^\\(["\\\/bfnrt]|u[0-9a-fA-F]{4})/.test(s.substr(i, 6))) fail("ký tự escape không hợp lệ", i);
                i += 2;
            } else i++;
        }
        var raw = s.substring(start, i);
        return { t: "string", raw: raw, v: JSON.parse(raw) };
    }
    function value() {
        ws();
        if (i >= s.length) fail("thiếu giá trị", i);
        var ch = s.charAt(i);
        if (ch === '"') return str();
        if (ch === "{" || ch === "[") {
            var obj = ch === "{", end = obj ? "}" : "]", node = { t: obj ? "object" : "array", c: [] };
            i++; ws();
            if (s.charAt(i) === end) { i++; return node; }
            while (true) {
                var k = node.c.length;
                ws();
                if (obj) {
                    if (s.charAt(i) !== '"') fail(s.charAt(i) === "}" ? "thừa dấu phẩy" : "tên khóa phải nằm trong dấu \"", i);
                    k = str().v;
                    ws();
                    if (s.charAt(i) !== ":") fail("thiếu dấu : sau tên khóa", i);
                    i++;
                } else if (s.charAt(i) === "]") fail("thừa dấu phẩy", i);
                node.c.push({ k: k, n: value() });
                ws();
                if (s.charAt(i) === ",") { i++; continue; }
                if (s.charAt(i) === end) { i++; return node; }
                fail("thiếu dấu , hoặc " + end, i);
            }
        }
        var m = /^[^\s,\]}:"\[{]+/.exec(s.substr(i, 2000));
        var w = m ? m[0] : ch;
        if (w === "true" || w === "false") { i += w.length; return { t: "boolean", raw: w, v: w }; }
        if (w === "null") { i += 4; return { t: "null", raw: w, v: w }; }
        if (/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(w)) { i += w.length; return { t: "number", raw: w, v: w }; }
        fail("giá trị không hợp lệ", i);
    }

    var root = value();
    ws();
    if (i < s.length) fail("thừa nội dung sau khi JSON đã kết thúc", i);
    return root;
}

// JSON bị bọc trong một chuỗi ("{\"a\":1}") thì mở lớp bọc ra.
function parseDoc(text) {
    var root = parseJson(text);
    if (root.t === "string" && /^\s*[\[{]/.test(root.v)) {
        try { return parseJson(root.v); } catch (e) { }
    }
    return root;
}

function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function kind(n) {
    if (n.t === "object") return "{ } " + n.c.length + " khóa";
    if (n.t === "array") return "[ ] " + n.c.length + " phần tử";
    return n.raw.length > 80 ? n.raw.substring(0, 80) + "…" : n.raw;
}
function indentSize() {
    try { return parseInt(INDENT) || 2; } catch (e) { return 2; }
}

function render(n, from, to) {
    var size = indentSize(), lines = [];
    function pad(l) {
        var r = "";
        for (var j = 0; j < l * size; j++) r += "&nbsp;";
        return r;
    }
    function walk(x, level, head, tail) {
        if (!x.c) { lines.push(pad(level) + head + esc(x.raw) + tail); return; }
        var a = x.t === "object" ? "{" : "[", b = x.t === "object" ? "}" : "]";
        if (!x.c.length) { lines.push(pad(level) + head + a + b + tail); return; }
        lines.push(pad(level) + head + a);
        x.c.forEach(function (e, j) {
            walk(e.n, level + 1, x.t === "object" ? "<b>" + esc(JSON.stringify(e.k)) + "</b>: " : "", j < x.c.length - 1 ? "," : "");
        });
        lines.push(pad(level) + b + tail);
    }
    if (from !== null && n.c) n = { t: n.t, c: n.c.slice(from, to) };
    walk(n, 0, "", "");
    return lines.join("<br>");
}

function hash(s) {
    var a = 5381, b = 52711;
    for (var j = 0; j < s.length; j++) {
        var c = s.charCodeAt(j);
        a = ((a * 33) ^ c) | 0;
        b = ((b * 31) + c) | 0;
    }
    return (a >>> 0).toString(16) + (b >>> 0).toString(16);
}
function docList() {
    try { return JSON.parse(localStorage.getItem("docs") || "[]"); } catch (e) { return []; }
}
function saveDoc(text, title, from) {
    var id = hash(from || text);
    var list = docList().filter(function (d) { return d.id !== id; });
    list.unshift({ id: id, title: title, from: from || "" });
    while (list.length > MAX_DOCS) localStorage.removeItem("doc_" + list.pop().id);
    localStorage.setItem("doc_" + id, text, true);
    localStorage.setItem("docs", JSON.stringify(list), true);
    return id;
}
function clearDocs() {
    docList().forEach(function (d) { localStorage.removeItem("doc_" + d.id); });
    localStorage.removeItem("docs");
}

function download(url) {
    var res = fetch(url, { headers: { "Accept": "application/json" }, timeout: 30000 });
    if (!res.ok) throw new Error("Không tải được link (HTTP " + res.status + ")");
    var text = res.text();
    if (/^\s*</.test(text)) throw new Error("Link này trả về trang web, không phải JSON");
    parseDoc(text);
    return saveDoc(text, url.replace(/^https?:\/\//, "").split(/[?#]/)[0], url);
}

function docUrl(id, at) {
    return BASE + id + (at ? "?at=" + encodeURIComponent(at) : "");
}
function step(k) {
    return "/" + String(k).replace(/~/g, "~0").replace(/\//g, "~1");
}

// Từ URL của tài liệu hoặc chương, trả về đúng nút JSON cần hiển thị.
function open(url) {
    var m = /json-viewer\.local\/doc\/([0-9a-f]+)/.exec(url);
    var id = m ? m[1] : download(url);
    function arg(name) {
        var x = m && new RegExp("[?&]" + name + "=([^&]*)").exec(url);
        return x ? decodeURIComponent(x[1]) : null;
    }
    var text = localStorage.getItem("doc_" + id);
    if (!text) throw new Error("JSON này đã bị xóa khỏi máy, hãy dán lại");
    var meta = docList().filter(function (d) { return d.id === id; })[0] || { title: "JSON", from: "" };
    var at = arg("at") || "", node = parseDoc(text);
    at.split("/").slice(1).forEach(function (p) {
        var key = p.replace(/~1/g, "/").replace(/~0/g, "~");
        var hit = (node.c || []).filter(function (e) { return String(e.k) === key; }).pop();
        if (!hit) throw new Error("Không còn mục " + at);
        node = hit.n;
    });
    var from = arg("from");
    return {
        id: id, meta: meta, at: at, node: node, length: text.length,
        from: from === null ? null : parseInt(from), to: parseInt(arg("to") || "0")
    };
}
