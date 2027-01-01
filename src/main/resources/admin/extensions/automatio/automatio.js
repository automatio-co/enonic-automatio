const authLib = require('/lib/xp/auth');
const contentLib = require('/lib/xp/content');
const contextLib = require('/lib/xp/context');
const gridLib = require('/lib/xp/grid');
const mustache = require('/lib/mustache');
const router = require('/lib/router')();
const staticLib = require('/lib/enonic/static');
const client = require('/lib/client');
const goals = require('/lib/goal');

const DAY = 24 * 60 * 60;
const jobs = gridLib.getMap(app.name + '.jobs');

const json = (status, body) => ({status, contentType: 'application/json', headers: {'Cache-Control': 'no-store'}, body: JSON.stringify(body)});

const show = (req) => ({
    contentType: 'text/html',
    body: mustache.render(resolve('automatio.html'), {
        assets: req.contextPath + '/_static',
        ask: req.contextPath + '/ask',
        job: req.contextPath + '/job',
        contentId: req.params.contentId || '',
        repository: req.params.repository || '',
        hasKey: client.hasKey()
    })
});

// Runs as the person who asks, so it finds only what that person may read.
const readContent = (repository, id) => contextLib.run({repository, branch: 'draft'}, () => contentLib.get({key: id}));

const ask = (req) => {
    // A form on another site cannot send this type without asking the browser first.
    if (String(req.contentType || '').indexOf('application/json') !== 0) {
        return json(415, {error: 'JSON only.'});
    }
    const order = JSON.parse(req.body);
    const text = String(order.text || '').trim();
    let contentText = '';
    if (order.along) {
        const content = /^com\.enonic\.cms\.[\w-]+$/.test(order.repository) && readContent(order.repository, String(order.contentId));
        if (!content) {
            return json(404, {error: 'The content was not found.'});
        }
        contentText = goals.contentText(content);
    }
    if (!text && !(contentText && order.kind === 'check')) {
        return json(400, {error: 'Write a question first.'});
    }
    if (!/^[\w-]{16,64}$/.test(order.id)) {
        return json(400, {error: 'The question has no id.'});
    }
    const started = client.start(goals.goal(order.kind, text, contentText), 'enonic-' + order.id);
    if (!started.ok) {
        return json(502, {error: started.error});
    }
    jobs.set({key: started.body.jobId, value: authLib.getUser().key, ttlSeconds: DAY});
    return json(200, {job: started.body.jobId});
};

// A person reads only the answers to their own questions.
const look = (req) => {
    const id = String(req.params.id || '');
    if (!/^[\w-]{1,100}$/.test(id) || jobs.get(id) !== authLib.getUser().key) {
        return json(404, {error: 'This question is not known any more.'});
    }
    const found = client.job(id);
    if (!found.ok) {
        // No answer, too many requests or a fault of the server: the page looks again.
        return found.status === 0 || found.status === 429 || found.status >= 500 ? json(200, {status: 'running'}) : json(502, {error: found.error});
    }
    return json(200, {status: found.body.status, result: found.body.result});
};

router.get('/_static/{path:.*}', (req) => staticLib.requestHandler(req, {index: false, root: '/assets', relativePath: (r) => r.pathParams.path}));
router.get('/job', look);
router.post('/ask', ask);
router.get('{path:.*}', show);

exports.GET = (req) => router.dispatch(req);
exports.POST = (req) => router.dispatch(req);
