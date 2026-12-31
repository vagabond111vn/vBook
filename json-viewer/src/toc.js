load('lib.js');

function execute(url) {
    try {
        var d = open(url), out = [];
        function add(name, at, from, to) {
            var u = BASE + d.id + "?at=" + encodeURIComponent(at);
            if (from !== undefined) u += "&from=" + from + "&to=" + to;
            out.push({ name: name, url: u, description: "", lock: false, pay: false });
        }
        function groups(n, at, label) {
            for (var i = 0; i < n.c.length; i += GROUP) {
                var to = Math.min(i + GROUP, n.c.length);
                add(label + "[" + i + (to - 1 > i ? " – " + (to - 1) : "") + "]", at, i, to);
            }
        }
        add("Toàn bộ", d.at);
        if (d.node.t === "array") groups(d.node, d.at, "");
        else (d.node.c || []).forEach(function (e) {
            if (e.n.t === "array" && e.n.c.length > GROUP) groups(e.n, d.at + step(e.k), e.k + " ");
            else add(e.k + "  " + kind(e.n), d.at + step(e.k));
        });
        return Response.success(out);
    } catch (e) {
        return Response.error(e.message || String(e));
    }
}
