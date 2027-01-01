import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Repository, Template } from '../src/index.ts';
import { TopicBranch } from './helper.ts';

const CONTENTS = { overview: 'O\n', changes: 'C\n', summary: 'S\n', references: 'R\n' };

const topicBranch = new TopicBranch();

test('known sections are filled and the rest is kept', () => {
  const template = 'Hello\n\n## Summary\n\n<!-- example\n## Not a heading\n-->\n\n## Checklist\n\n- [ ] Tested\n';

  assert.equal(new Template(template).fill(CONTENTS), 'Hello\n\n## Summary\n\nS\n\n## Checklist\n\n- [ ] Tested\n');
});

test('the template of the repository comes first', () => {
  const repository = new Repository(topicBranch.work);

  assert.ok(Template.load({ repository }).fill(CONTENTS).includes('## 1. Overview\n\nO\n'));
  topicBranch.commit({ '.github/PULL_REQUEST_TEMPLATE.md': '## Links\n' }, 'Add');

  assert.equal(Template.load({ repository }).fill(CONTENTS), '## Links\n\nR\n');
});

test('a missing template is an error', () => {
  assert.throws(() => Template.load({ repository: new Repository(topicBranch.work), path: 'nowhere.md' }), {
    message: 'Template `nowhere.md` does not exist',
  });
});
