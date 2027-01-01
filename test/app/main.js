// Only for the tests: a project with one article.
const contentLib = require('/lib/xp/content');
const contextLib = require('/lib/xp/context');
const projectLib = require('/lib/xp/project');

contextLib.run({user: {login: 'su', idProvider: 'system'}, principals: ['role:system.admin'], repository: 'com.enonic.cms.default', branch: 'draft'}, () => {
    try {
        if (!projectLib.get({id: 'magazine'})) {
            projectLib.create({id: 'magazine', displayName: 'Magazine', readAccess: {public: false}, permissions: {}});
        }
        const made = contextLib.run({repository: 'com.enonic.cms.magazine', branch: 'draft'}, () => contentLib.create({
            name: 'bridge',
            parentPath: '/',
            displayName: 'Two bridges, one day',
            contentType: app.name + ':article',
            data: {
                intro: 'What to see in Budapest between breakfast and dinner.',
                body: '<p>The <strong>Chain Bridge</strong> opened in 1849 and was the first permanent bridge across the Danube in Hungary.</p><p>Its lions have no tongues, a popular story says.</p>'
            }
        }));
        log.info('TEST content %s', made._id);
    } catch (e) {
        log.error('TEST content failed: %s', e.message || e);
    }
});
