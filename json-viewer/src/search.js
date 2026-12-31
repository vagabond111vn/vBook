load('lib.js');

function recent() {
    return docList().map(function (d) {
        return { name: d.title, link: docUrl(d.id), description: d.from || "JSON đã dán", tag: "" };
    });
}

function find(word) {
    var last = docList()[0];
    if (!last) throw new Error("Hãy dán JSON hoặc link JSON vào ô tìm kiếm");
    var out = [], needle = word.toLowerCase();
    (function walk(n, at) {
        (n.c || []).forEach(function (e) {
            if (out.length >= 100) return;
            var path = at + step(e.k);
            var hit = (n.t === "object" && e.k.toLowerCase().indexOf(needle) !== -1) ||
                (!e.n.c && String(e.n.v).toLowerCase().indexOf(needle) !== -1);
            if (hit) out.push({ name: path, link: docUrl(last.id, path), description: kind(e.n), tag: "" });
            walk(e.n, path);
        });
    })(open(docUrl(last.id)).node, "");
    if (!out.length) throw new Error("Không thấy \"" + word + "\" trong " + last.title);
    return out;
}

function execute(query, page) {
    query = (query || "").trim();
    try {
        if (!query) return Response.success(recent(), "");
        if (query.toLowerCase() === "xóa hết") {
            clearDocs();
            return Response.success([], "");
        }
        if (/^https?:\/\/\S+$/i.test(query)) {
            download(query);
            return Response.success(recent().slice(0, 1), "");
        }
        if (/^\uFEFF?\s*([\[{]|"\s*[\[{])/.test(query)) {
            var root = parseDoc(query);
            var names = root.t === "object" ? root.c.slice(0, 3).map(function (e) { return e.k; }).join(", ") : "";
            saveDoc(query, "JSON: " + (names || kind(root)));
            return Response.success(recent().slice(0, 1), "");
        }
        return Response.success(find(query), "");
    } catch (e) {
        return Response.error(e.message || String(e));
    }
}
