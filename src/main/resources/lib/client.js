// Calls to the Automatio API (https://automatio.ai/api-docs). No call waits for the end of a job.
const httpClient = require('/lib/http-client');

// Fixed on purpose: no setting can send the key to another address.
const BASE_URL = 'https://automatio.ai/api/v1';

const apiKey = () => String(app.config.apiKey || '').trim();

const words = (status, answer) => {
    if (status === 401) {
        return 'Automatio does not accept the API key. It is wrong or was deleted.';
    }
    const parts = answer ? [answer.error, answer.remedy && answer.remedy.action].filter((part) => typeof part === 'string' && part) : [];
    return parts.length ? parts.join(' ') : 'Automatio answered with the code ' + status + '.';
};

// Returns {ok, status, body} or {ok: false, status, error}. The status is 0 when no answer came.
const request = (method, path, body) => {
    let response;
    try {
        response = httpClient.request({
            url: BASE_URL + path,
            method,
            headers: {Authorization: 'Bearer ' + apiKey(), Accept: 'application/json', 'User-Agent': 'enonic-automatio/' + app.version},
            contentType: body ? 'application/json' : undefined,
            body: body ? JSON.stringify(body) : undefined,
            connectionTimeout: 10000,
            readTimeout: 30000,
            followRedirects: false
        });
    } catch (e) {
        log.warning('Automatio was not reached: %s', e.message || e);
        return {ok: false, status: 0, error: 'automatio.ai was not reached.'};
    }
    let answer = null;
    try {
        answer = JSON.parse(response.body);
    } catch (e) {
        // No JSON: the status says enough.
    }
    if (response.status >= 200 && response.status < 300 && answer) {
        return {ok: true, status: response.status, body: answer};
    }
    log.warning('Automatio answered %s to %s %s', response.status, method, path.split('/')[1]);
    return {ok: false, status: response.status, error: words(response.status, answer)};
};

exports.hasKey = () => apiKey() !== '';
// The same idempotency key always means the same job, so a second try never starts a second one.
exports.start = (goal, idempotencyKey) => request('POST', '/agent', {goal, idempotencyKey});
exports.job = (id) => request('GET', '/agent/' + encodeURIComponent(id));
