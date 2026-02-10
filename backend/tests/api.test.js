const http = require('http');

const BASE = 'http://localhost:3033';

function request(method, path, body) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE);
    const options = {
      method,
      hostname: url.hostname,
      port: url.port,
      path: url.pathname + url.search,
      headers: { 'Content-Type': 'application/json' },
    };

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });

    req.on('error', reject);
    if (body) req.write(JSON.stringify(body));
    req.end();
  });
}

// Simple test runner
let passed = 0;
let failed = 0;
const failures = [];

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    failures.push({ name, error: err.message });
    console.log(`  ✗ ${name}: ${err.message}`);
  }
}

async function cleanup() {
  const res = await request('GET', '/api/boards');
  for (const board of res.body) {
    await request('DELETE', `/api/boards/${board.id}`);
  }
}

async function run() {
  console.log('\nBackend API Tests\n');

  await cleanup();

  // Board tests
  console.log('Boards:');

  let boardId;
  await test('create board', async () => {
    const res = await request('POST', '/api/boards', { title: 'Test Board', background: '#0079bf' });
    assert(res.status === 201, `Expected 201 got ${res.status}`);
    assert(res.body.title === 'Test Board', 'Title mismatch');
    assert(res.body.id, 'Missing id');
    boardId = res.body.id;
  });

  await test('list boards', async () => {
    const res = await request('GET', '/api/boards');
    assert(res.status === 200, `Expected 200 got ${res.status}`);
    assert(Array.isArray(res.body), 'Expected array');
    assert(res.body.length >= 1, 'Expected at least 1 board');
  });

  await test('get board by id', async () => {
    const res = await request('GET', `/api/boards/${boardId}`);
    assert(res.status === 200, `Expected 200 got ${res.status}`);
    assert(res.body.title === 'Test Board', 'Title mismatch');
    assert(Array.isArray(res.body.lists), 'Missing lists');
    assert(Array.isArray(res.body.labels), 'Missing labels');
  });

  await test('update board', async () => {
    const res = await request('PUT', `/api/boards/${boardId}`, { title: 'Updated Board' });
    assert(res.status === 200, `Expected 200 got ${res.status}`);
    assert(res.body.title === 'Updated Board', 'Title not updated');
  });

  await test('archive board', async () => {
    const res = await request('PATCH', `/api/boards/${boardId}/archive`, { archived: true });
    assert(res.status === 200, `Expected 200 got ${res.status}`);
    assert(res.body.archived === true, 'Not archived');
  });

  await test('unarchive board', async () => {
    const res = await request('PATCH', `/api/boards/${boardId}/archive`, { archived: false });
    assert(res.body.archived === false, 'Not unarchived');
  });

  // List tests
  console.log('\nLists:');

  let listId;
  await test('create list', async () => {
    const res = await request('POST', '/api/lists', { board_id: boardId, title: 'To Do' });
    assert(res.status === 201, `Expected 201 got ${res.status}`);
    assert(res.body.title === 'To Do', 'Title mismatch');
    listId = res.body.id;
  });

  let list2Id;
  await test('create second list', async () => {
    const res = await request('POST', '/api/lists', { board_id: boardId, title: 'Done' });
    assert(res.status === 201, `Expected 201 got ${res.status}`);
    list2Id = res.body.id;
  });

  await test('update list title', async () => {
    const res = await request('PUT', `/api/lists/${listId}`, { title: 'To Do Now' });
    assert(res.body.title === 'To Do Now', 'Title not updated');
  });

  await test('reorder lists', async () => {
    const res = await request('PUT', '/api/lists/reorder', { board_id: boardId, list_ids: [list2Id, listId] });
    assert(res.body.success === true, 'Reorder failed');

    const boardRes = await request('GET', `/api/boards/${boardId}`);
    assert(boardRes.body.lists[0].id === list2Id, 'List order wrong');
  });

  await test('archive list', async () => {
    const res = await request('PATCH', `/api/lists/${list2Id}/archive`, { archived: true });
    assert(res.body.archived === true, 'Not archived');
  });

  // Card tests
  console.log('\nCards:');

  let cardId;
  await test('create card', async () => {
    const res = await request('POST', '/api/cards', { list_id: listId, title: 'First Card' });
    assert(res.status === 201, `Expected 201 got ${res.status}`);
    assert(res.body.title === 'First Card', 'Title mismatch');
    assert(Array.isArray(res.body.labels), 'Missing labels');
    cardId = res.body.id;
  });

  let card2Id;
  await test('create second card', async () => {
    const res = await request('POST', '/api/cards', { list_id: listId, title: 'Second Card' });
    card2Id = res.body.id;
  });

  await test('get card detail', async () => {
    const res = await request('GET', `/api/cards/${cardId}`);
    assert(res.status === 200, `Expected 200 got ${res.status}`);
    assert(res.body.title === 'First Card', 'Title mismatch');
    assert(Array.isArray(res.body.checklists), 'Missing checklists');
    assert(Array.isArray(res.body.activities), 'Missing activities');
  });

  await test('update card', async () => {
    const res = await request('PUT', `/api/cards/${cardId}`, {
      title: 'Updated Card',
      description: '# Test\n\nMarkdown content',
      due_date: '2026-03-15T00:00:00Z',
      completed: true
    });
    assert(res.body.title === 'Updated Card', 'Title not updated');
    assert(res.body.description.includes('Markdown'), 'Description not updated');
    assert(res.body.completed === true, 'Not completed');
    assert(res.body.due_date, 'Due date not set');
  });

  await test('reorder cards', async () => {
    const res = await request('PUT', '/api/cards/reorder', { list_id: listId, card_ids: [card2Id, cardId] });
    assert(res.body.success === true, 'Reorder failed');
  });

  await test('archive card', async () => {
    const res = await request('PATCH', `/api/cards/${card2Id}/archive`, { archived: true });
    assert(res.body.archived === true, 'Not archived');
  });

  // Label tests
  console.log('\nLabels:');

  let labelId;
  await test('create label', async () => {
    const res = await request('POST', '/api/labels', { board_id: boardId, name: 'Bug', color: '#eb5a46' });
    assert(res.status === 201, `Expected 201 got ${res.status}`);
    assert(res.body.name === 'Bug', 'Name mismatch');
    labelId = res.body.id;
  });

  await test('add label to card', async () => {
    const res = await request('POST', `/api/cards/${cardId}/labels`, { label_id: labelId });
    assert(res.body.success === true, 'Failed to add label');
  });

  await test('card detail includes label', async () => {
    const res = await request('GET', `/api/cards/${cardId}`);
    assert(res.body.labels.length === 1, `Expected 1 label, got ${res.body.labels.length}`);
    assert(res.body.labels[0].name === 'Bug', 'Label name mismatch');
  });

  await test('remove label from card', async () => {
    const res = await request('DELETE', `/api/cards/${cardId}/labels/${labelId}`);
    assert(res.body.success === true, 'Failed to remove label');

    const cardRes = await request('GET', `/api/cards/${cardId}`);
    assert(cardRes.body.labels.length === 0, 'Label not removed');
  });

  await test('update label', async () => {
    const res = await request('PUT', `/api/labels/${labelId}`, { name: 'Critical', color: '#ff0000' });
    assert(res.body.name === 'Critical', 'Name not updated');
  });

  // Checklist tests
  console.log('\nChecklists:');

  let checklistId;
  await test('create checklist', async () => {
    const res = await request('POST', '/api/checklists', { card_id: cardId, title: 'Tasks' });
    assert(res.status === 201, `Expected 201 got ${res.status}`);
    assert(res.body.title === 'Tasks', 'Title mismatch');
    checklistId = res.body.id;
  });

  let itemId;
  await test('create checklist item', async () => {
    const res = await request('POST', `/api/checklists/${checklistId}/items`, { title: 'Item 1' });
    assert(res.status === 201, `Expected 201 got ${res.status}`);
    assert(res.body.title === 'Item 1', 'Title mismatch');
    itemId = res.body.id;
  });

  await test('toggle checklist item', async () => {
    const res = await request('PUT', `/api/checklists/items/${itemId}`, { completed: true });
    assert(res.body.completed === true, 'Not completed');
  });

  await test('card detail includes checklist', async () => {
    const res = await request('GET', `/api/cards/${cardId}`);
    assert(res.body.checklists.length === 1, 'Missing checklist');
    assert(res.body.checklists[0].items.length === 1, 'Missing items');
    assert(res.body.checklists[0].items[0].completed === true, 'Item not completed');
  });

  await test('delete checklist item', async () => {
    await request('DELETE', `/api/checklists/items/${itemId}`);
    const res = await request('GET', `/api/cards/${cardId}`);
    assert(res.body.checklists[0].items.length === 0, 'Item not deleted');
  });

  await test('delete checklist', async () => {
    await request('DELETE', `/api/checklists/${checklistId}`);
    const res = await request('GET', `/api/cards/${cardId}`);
    assert(res.body.checklists.length === 0, 'Checklist not deleted');
  });

  // Search tests
  console.log('\nSearch:');

  await test('search finds cards', async () => {
    const res = await request('GET', '/api/search?q=Updated');
    assert(res.body.cards.length >= 1, 'No cards found');
    assert(res.body.cards[0].title === 'Updated Card', 'Wrong card found');
  });

  await test('search finds boards', async () => {
    const res = await request('GET', '/api/search?q=Updated');
    assert(res.body.boards.length >= 1, 'No boards found');
  });

  await test('empty search returns empty', async () => {
    const res = await request('GET', '/api/search?q=');
    assert(res.body.boards.length === 0, 'Expected empty boards');
    assert(res.body.cards.length === 0, 'Expected empty cards');
  });

  // Activity tests
  console.log('\nActivities:');

  await test('activities are logged', async () => {
    const res = await request('GET', `/api/activities?board_id=${boardId}`);
    assert(res.body.length > 0, 'No activities');
    assert(res.body.some(a => a.action === 'board_created'), 'Missing board_created');
    assert(res.body.some(a => a.action === 'card_created'), 'Missing card_created');
  });

  // Export/Import tests
  console.log('\nExport/Import:');

  await test('export data', async () => {
    const res = await request('GET', '/api/export');
    assert(res.body.version === 1, 'Wrong version');
    assert(res.body.data.boards.length >= 1, 'No boards in export');
    assert(res.body.data.lists.length >= 1, 'No lists in export');
    assert(res.body.data.cards.length >= 1, 'No cards in export');
  });

  // Delete tests
  console.log('\nDeletion:');

  await test('delete card', async () => {
    const res = await request('DELETE', `/api/cards/${cardId}`);
    assert(res.body.success === true, 'Delete failed');

    const getRes = await request('GET', `/api/cards/${cardId}`);
    assert(getRes.status === 404, 'Card still exists');
  });

  await test('delete list', async () => {
    const res = await request('DELETE', `/api/lists/${listId}`);
    assert(res.body.success === true, 'Delete failed');
  });

  await test('delete board', async () => {
    const res = await request('DELETE', `/api/boards/${boardId}`);
    assert(res.body.success === true, 'Delete failed');

    const getRes = await request('GET', `/api/boards/${boardId}`);
    assert(getRes.status === 404, 'Board still exists');
  });

  // Error handling tests
  console.log('\nError Handling:');

  await test('404 for non-existent board', async () => {
    const res = await request('GET', '/api/boards/00000000-0000-0000-0000-000000000000');
    assert(res.status === 404, `Expected 404 got ${res.status}`);
  });

  await test('400 for missing title', async () => {
    const res = await request('POST', '/api/boards', {});
    assert(res.status === 400, `Expected 400 got ${res.status}`);
  });

  // Summary
  console.log(`\n${'─'.repeat(40)}`);
  console.log(`Results: ${passed} passed, ${failed} failed`);
  if (failures.length > 0) {
    console.log('\nFailed:');
    failures.forEach(f => console.log(`  ✗ ${f.name}: ${f.error}`));
  }
  console.log();

  process.exit(failed > 0 ? 1 : 0);
}

run().catch(err => {
  console.error('Test runner error:', err);
  process.exit(1);
});
