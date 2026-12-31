load('lib.js');

function execute(url) {
    try {
        var d = open(url), count = 0, depth = 0;
        (function walk(n, l) {
            count++;
            if (l > depth) depth = l;
            (n.c || []).forEach(function (e) { walk(e.n, l + 1); });
        })(d.node, 0);
        return Response.success({
            name: d.at || d.meta.title,
            author: "JSON hợp lệ",
            description: (d.node.c || []).slice(0, 30).map(function (e) {
                return esc(e.k + ": " + kind(e.n));
            }).join("<br>") || esc(kind(d.node)),
            detail: "Gốc: " + esc(kind(d.node)) + "<br>Tổng số giá trị: " + count + "<br>Độ sâu: " + depth + "<br>Cả file: " + d.length + " ký tự" +
                (d.meta.from ? "<br>Nguồn: " + esc(d.meta.from) : ""),
            url: docUrl(d.id, d.at),
            type: "novel",
            format: "novel",
            ongoing: false
        });
    } catch (e) {
        return Response.error(e.message || String(e));
    }
}
