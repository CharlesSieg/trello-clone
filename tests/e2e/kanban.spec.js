const { test, expect } = require('@playwright/test');

// Clean up before tests
test.beforeEach(async ({ request }) => {
  // Get all boards and delete them
  const boards = await request.get('/api/boards');
  const boardList = await boards.json();
  for (const board of boardList) {
    await request.delete(`/api/boards/${board.id}`);
  }
});

test.describe('Home Page', () => {
  test('shows empty state when no boards exist', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('text=No boards yet')).toBeVisible();
  });

  test('can create a new board', async ({ page }) => {
    await page.goto('/');
    await page.click('text=Create new board');
    await page.fill('[data-testid="new-board-title"]', 'My Test Board');
    await page.click('[data-testid="create-board-submit"]');

    // Should navigate to board view
    await expect(page).toHaveURL(/\/board\//);
    await expect(page.locator('[data-testid="board-title"]')).toHaveValue('My Test Board');
  });

  test('shows boards on home page', async ({ page, request }) => {
    // Create a board via API
    await request.post('/api/boards', {
      data: { title: 'Board One', background: '#0079bf' }
    });

    await page.goto('/');
    await expect(page.locator('text=Board One')).toBeVisible();
  });
});

test.describe('Board View', () => {
  let boardId;

  test.beforeEach(async ({ request }) => {
    const res = await request.post('/api/boards', {
      data: { title: 'Test Board', background: '#0079bf' }
    });
    const board = await res.json();
    boardId = board.id;
  });

  test('can create a list', async ({ page }) => {
    await page.goto(`/board/${boardId}`);
    await page.click('[data-testid="add-list-btn"]');
    await page.fill('[data-testid="new-list-title"]', 'To Do');
    await page.click('[data-testid="create-list-submit"]');

    await expect(page.locator('input[value="To Do"]')).toBeVisible();
  });

  test('can create a card in a list', async ({ page, request }) => {
    // Create a list first
    const listRes = await request.post('/api/lists', {
      data: { board_id: boardId, title: 'To Do' }
    });
    const list = await listRes.json();

    await page.goto(`/board/${boardId}`);

    await page.click(`[data-testid="add-card-btn-${list.id}"]`);
    await page.fill('[data-testid="new-card-title"]', 'My First Card');
    await page.click('[data-testid="create-card-submit"]');

    await expect(page.locator('text=My First Card')).toBeVisible();
  });

  test('can open card detail modal', async ({ page, request }) => {
    const listRes = await request.post('/api/lists', {
      data: { board_id: boardId, title: 'To Do' }
    });
    const list = await listRes.json();

    const cardRes = await request.post('/api/cards', {
      data: { list_id: list.id, title: 'Detail Test Card' }
    });
    const card = await cardRes.json();

    await page.goto(`/board/${boardId}`);
    await page.click(`[data-testid="card-${card.id}"]`);

    await expect(page.locator('[data-testid="card-detail-title"]')).toBeVisible();
    await expect(page.locator('[data-testid="card-detail-title"]')).toHaveValue('Detail Test Card');
  });

  test('can edit card description with markdown', async ({ page, request }) => {
    const listRes = await request.post('/api/lists', {
      data: { board_id: boardId, title: 'To Do' }
    });
    const list = await listRes.json();

    const cardRes = await request.post('/api/cards', {
      data: { list_id: list.id, title: 'Desc Card' }
    });
    const card = await cardRes.json();

    await page.goto(`/board/${boardId}`);
    await page.click(`[data-testid="card-${card.id}"]`);

    // Click description to edit
    await page.click('[data-testid="card-description-preview"]');
    await page.fill('[data-testid="card-description-input"]', '# Hello World\n\nThis is **bold**');
    await page.click('text=Save');

    // Check rendered markdown
    await expect(page.locator('.description-preview h1')).toContainText('Hello World');
    await expect(page.locator('.description-preview strong')).toContainText('bold');
  });

  test('can add and toggle checklist items', async ({ page, request }) => {
    const listRes = await request.post('/api/lists', {
      data: { board_id: boardId, title: 'To Do' }
    });
    const list = await listRes.json();

    const cardRes = await request.post('/api/cards', {
      data: { list_id: list.id, title: 'Checklist Card' }
    });
    const card = await cardRes.json();

    await page.goto(`/board/${boardId}`);
    await page.click(`[data-testid="card-${card.id}"]`);

    // Add checklist via sidebar button
    await page.locator('.card-detail-sidebar .sidebar-btn', { hasText: 'Checklist' }).click();
    await page.locator('.card-detail-sidebar .btn-primary').click();

    await expect(page.locator('.checklist')).toBeVisible();

    // Add item
    await page.locator('.checklist .btn:has-text("Add an item")').click();
    const input = page.locator('.checklist-add-item input');
    await input.fill('First item');
    await input.press('Enter');

    await expect(page.locator('text=First item')).toBeVisible();

    // Toggle item
    await page.locator('.checklist-item input[type="checkbox"]').first().click();
    await expect(page.locator('.checklist-progress-fill')).toHaveCSS('width', /[^0]/);
  });

  test('can use labels on a card', async ({ page, request }) => {
    const listRes = await request.post('/api/lists', {
      data: { board_id: boardId, title: 'To Do' }
    });
    const list = await listRes.json();

    // Create a label
    await request.post('/api/labels', {
      data: { board_id: boardId, name: 'Bug', color: '#eb5a46' }
    });

    const cardRes = await request.post('/api/cards', {
      data: { list_id: list.id, title: 'Label Card' }
    });
    const card = await cardRes.json();

    await page.goto(`/board/${boardId}`);
    await page.click(`[data-testid="card-${card.id}"]`);

    // Open label picker via sidebar button
    await page.locator('.card-detail-sidebar .sidebar-btn', { hasText: 'Labels' }).click();

    // Click the Bug label
    await page.locator('.label-picker-swatch:has-text("Bug")').click();

    // Label should now be visible on card
    await expect(page.locator('.card-detail-labels .detail-label')).toBeVisible();
  });

  test('can set due date on a card', async ({ page, request }) => {
    const listRes = await request.post('/api/lists', {
      data: { board_id: boardId, title: 'To Do' }
    });
    const list = await listRes.json();

    const cardRes = await request.post('/api/cards', {
      data: { list_id: list.id, title: 'Due Date Card' }
    });
    const card = await cardRes.json();

    await page.goto(`/board/${boardId}`);
    await page.click(`[data-testid="card-${card.id}"]`);

    // Set due date
    await page.fill('input[type="date"]', '2026-03-15');

    // Wait for API call
    await page.waitForTimeout(500);

    // Close modal and check card has due date badge
    await page.click('.modal-close');
    await expect(page.locator('.card-badge').first()).toBeVisible();
  });

  test('filter bar works', async ({ page, request }) => {
    const listRes = await request.post('/api/lists', {
      data: { board_id: boardId, title: 'To Do' }
    });
    const list = await listRes.json();

    await request.post('/api/cards', {
      data: { list_id: list.id, title: 'Card A' }
    });
    const card2Res = await request.post('/api/cards', {
      data: { list_id: list.id, title: 'Card B' }
    });
    const card2 = await card2Res.json();

    // Mark card B as completed
    await request.put(`/api/cards/${card2.id}`, {
      data: { completed: true }
    });

    await page.goto(`/board/${boardId}`);

    // Open filters
    await page.click('text=Filter');

    // Filter by Status = incomplete
    await page.locator('.filter-bar label', { hasText: 'Status' }).locator('select').selectOption('incomplete');
    await expect(page.locator('.card-title:has-text("Card A")')).toBeVisible();
    await expect(page.locator('.card-title:has-text("Card B")')).not.toBeVisible();
  });
});

test.describe('Search', () => {
  test('can search for cards', async ({ page, request }) => {
    const boardRes = await request.post('/api/boards', {
      data: { title: 'Search Board', background: '#519839' }
    });
    const board = await boardRes.json();

    const listRes = await request.post('/api/lists', {
      data: { board_id: board.id, title: 'List' }
    });
    const list = await listRes.json();

    await request.post('/api/cards', {
      data: { list_id: list.id, title: 'Unique Searchable Card' }
    });

    await page.goto('/');
    await page.click('text=Search');

    await page.fill('[data-testid="search-input"]', 'Unique');
    await page.waitForTimeout(500);

    await expect(page.locator('text=Unique Searchable Card')).toBeVisible();
  });
});

test.describe('Navigation', () => {
  test('can navigate between home and board', async ({ page, request }) => {
    const boardRes = await request.post('/api/boards', {
      data: { title: 'Nav Board', background: '#0079bf' }
    });
    const board = await boardRes.json();

    await page.goto('/');
    await page.click('text=Nav Board');
    await expect(page).toHaveURL(`/board/${board.id}`);

    // Go back home
    await page.click('.header-logo');
    await expect(page).toHaveURL('/');
  });
});

test.describe('Dark Mode', () => {
  test('can toggle dark mode', async ({ page }) => {
    await page.goto('/');

    // Click dark mode toggle
    const themeAttr = await page.getAttribute('html', 'data-theme');

    await page.click('[data-testid="dark-mode-toggle"]');

    // Theme should have changed
    const newThemeAttr = await page.getAttribute('html', 'data-theme');
    expect(newThemeAttr).not.toBe(themeAttr);
  });
});
