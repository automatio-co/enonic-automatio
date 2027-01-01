(function () {
    const root = document.getElementById('automatio');
    const form = root && root.querySelector('form');
    if (!form) {
        return;
    }
    const state = root.querySelector('.automatio-state');
    const answer = root.querySelector('.automatio-answer');
    const copy = root.querySelector('.automatio-copy');
    const button = form.querySelector('button');
    const text = form.elements.text;
    const memory = 'automatio:' + root.dataset.repository + ':' + root.dataset.content;
    let markdown = '';

    // Markdown to elements. Text stays text: nothing from the web is ever read as HTML.
    const inline = (parent, line) => {
        const pattern = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*(.+?)\*\*|`([^`]+)`|(https?:\/\/[^\s<>)\]]+)/g;
        let last = 0;
        for (let hit = pattern.exec(line); hit; hit = pattern.exec(line)) {
            parent.append(line.slice(last, hit.index));
            last = hit.index + hit[0].length;
            const one = document.createElement(hit[3] ? 'strong' : hit[4] ? 'code' : 'a');
            if (hit[3]) {
                inline(one, hit[3]);
            } else {
                one.textContent = hit[4] || hit[1] || hit[5];
            }
            if (one.tagName === 'A') {
                one.href = hit[2] || hit[5];
                one.target = '_blank';
                one.rel = 'noopener noreferrer';
            }
            parent.append(one);
        }
        parent.append(line.slice(last));
    };
    const render = (source) => {
        answer.textContent = '';
        let list = null;
        let code = null;
        let table = null;
        source.split('\n').forEach((line) => {
            if (/^\s*```/.test(line)) {
                code = code ? null : answer.appendChild(document.createElement('pre'));
                list = null;
                return;
            }
            if (code) {
                code.append(line + '\n');
                return;
            }
            const cells = /^\s*\|(.*)\|\s*$/.exec(line);
            if (!cells) {
                table = null;
            } else if (/^[\s|:-]+$/.test(cells[1])) {
                return;
            } else {
                list = null;
                const row = (table || (table = answer.appendChild(document.createElement('table')))).insertRow();
                cells[1].split('|').forEach((cell) => inline(row.appendChild(document.createElement(table.rows.length > 1 ? 'td' : 'th')), cell.trim()));
                return;
            }
            const item = /^\s*(?:([-*+])|\d+[.)])\s+(.*)$/.exec(line);
            const title = /^#{1,6}\s+(.*)$/.exec(line);
            if (item) {
                const kind = item[1] ? 'UL' : 'OL';
                if (!list || list.tagName !== kind) {
                    list = answer.appendChild(document.createElement(kind));
                }
                inline(list.appendChild(document.createElement('li')), item[2]);
            } else if (line.trim() && !/^\s*([-*_])\s*(\1\s*){2,}$/.test(line)) {
                list = null;
                inline(answer.appendChild(document.createElement(title ? 'h4' : 'p')), title ? title[1] : line);
            }
        });
    };

    const say = (words, isError) => {
        state.textContent = words;
        state.classList.toggle('is-error', Boolean(isError));
    };
    const done = (words, isError) => {
        say(words, isError);
        button.disabled = false;
    };
    const call = (url, options) => fetch(url, Object.assign({credentials: 'same-origin'}, options)).then((response) =>
        response.json().catch(() => ({error: 'Enonic XP answered with the code ' + response.status + '.'})));

    const wait = (job, began) => {
        // The panel was closed or shows another content: its own script goes on there.
        if (!root.isConnected) {
            return;
        }
        call(root.dataset.job + '?id=' + encodeURIComponent(job)).catch(() => ({status: 'running'})).then((found) => {
            if (found.error) {
                sessionStorage.removeItem(memory);
                done(found.error, true);
            } else if (found.status === 'running') {
                say('Looking on the web. This takes from some seconds to a few minutes. You can close the panel and come back.');
                if (Date.now() - began > 60 * 60 * 1000) {
                    done('There was no answer within an hour.', true);
                } else {
                    setTimeout(() => wait(job, began), 4000);
                }
            } else if (found.status === 'completed' && found.result) {
                markdown = found.result;
                render(markdown);
                copy.hidden = false;
                done('');
            } else {
                sessionStorage.removeItem(memory);
                done('There is no answer, the question ended as: ' + found.status + '.', true);
            }
        });
    };
    const start = (job) => {
        button.disabled = true;
        answer.textContent = '';
        copy.hidden = true;
        wait(job, Date.now());
    };

    form.addEventListener('change', () => {
        const isCheck = form.elements.kind.value === 'check';
        text.placeholder = isCheck ? 'Paste a text, or tick the box below.' : 'What do you want to know?';
    });
    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
        button.disabled = true;
        say('Sending …');
        call(root.dataset.ask, {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                id,
                kind: form.elements.kind.value,
                text: text.value,
                along: form.elements.along.checked,
                contentId: root.dataset.content,
                repository: root.dataset.repository
            })
        }).then((started) => {
            if (started.error) {
                done(started.error, true);
                return;
            }
            sessionStorage.setItem(memory, started.job);
            start(started.job);
        }, () => done('Enonic XP was not reached.', true));
    });
    copy.addEventListener('click', () => navigator.clipboard.writeText(markdown).then(() => say('Copied.'), () => say('The browser does not allow copying here.', true)));

    const earlier = sessionStorage.getItem(memory);
    if (earlier) {
        start(earlier);
    }
})();
