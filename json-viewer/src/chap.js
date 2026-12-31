load('lib.js');

function execute(url) {
    try {
        var d = open(url);
        return Response.success(render(d.node, d.from, d.to));
    } catch (e) {
        return Response.error(e.message || String(e));
    }
}
