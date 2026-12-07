import { SecurityUtils } from '../utils/security.js';
import { HapticUtils } from '../utils/haptics.js';
import { Feedback } from './feedback.js';

export class ListsView {
  constructor({ state, callbacks }) {
    this.state = state;
    this.callbacks = callbacks;

    this.listFilterProject = document.getElementById('listFilterProject');
    this.newListItemText = document.getElementById('newListItemText');
    this.addListItemForm = document.getElementById('addListItemForm');
    this.listsContainer = document.getElementById('listsContainer');

    this._bindEvents();
  }

  _bindEvents() {
    this.listFilterProject.addEventListener('change', () => this.render());

    this.addListItemForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.addListItem();
    });

    this.listsContainer.addEventListener('click', (e) => {
      const target = e.target.closest('[data-action]');
      if (!target) return;

      const action = target.getAttribute('data-action');
      const id = parseInt(target.getAttribute('data-id'), 10);
      const project = target.getAttribute('data-project');

      if (action === 'toggle-item' && !Number.isNaN(id)) {
        this.toggleListItem(id);
      } else if (action === 'delete-item' && !Number.isNaN(id)) {
        this.deleteListItem(id);
      } else if (action === 'clear-completed' && project) {
        this.clearCompleted(project);
      } else if (action === 'archive-group' && project) {
        this.deleteProjectGroup(project);
      }
    });
  }

  render() {
    const projectFilter = this.listFilterProject.value;
    let filtered = this.state.lists;
    if (projectFilter !== 'All') {
      filtered = filtered.filter((item) => item.project === projectFilter);
    }

    if (filtered.length === 0) {
      this.listsContainer.innerHTML = `
        <div class="mono-empty">
          <i class="fas fa-clipboard-list" style="font-size: 22px;" aria-hidden="true"></i>
          <div>No checklist items</div>
          <div class="mono-hint">Select a specific project above and add tasks or materials.</div>
        </div>
      `;
      return;
    }

    const grouped = {};
    for (const item of filtered) {
      if (!grouped[item.project]) grouped[item.project] = [];
      grouped[item.project].push(item);
    }

    this.listsContainer.innerHTML = Object.keys(grouped)
      .sort()
      .map((project) => {
        const items = grouped[project];
        const completedCount = items.filter((i) => i.isCompleted).length;
        const totalCount = items.length;
        const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
        const allCompleted = completedCount === totalCount;
        const escapedProj = SecurityUtils.escapeHtml(project);

        return `
          <div class="list-group" data-group-project="${escapedProj}">
            <div class="list-group-header">
              <h3 class="list-group-title">${escapedProj}</h3>
              <div class="list-group-actions">
                <span class="mono-badge ${allCompleted ? 'mono-badge--active' : ''}">${completedCount}/${totalCount} DONE</span>
                ${
                  !allCompleted && completedCount > 0
                    ? `<button type="button" class="mono-btn mono-btn--sm" data-action="clear-completed" data-project="${escapedProj}">
                         <i class="fas fa-broom" aria-hidden="true"></i> Clear
                       </button>`
                    : ''
                }
                ${
                  allCompleted
                    ? `<button type="button" class="mono-btn mono-btn--sm mono-btn-success" data-action="archive-group" data-project="${escapedProj}">
                         <i class="fas fa-check-double" aria-hidden="true"></i> Archive
                       </button>`
                    : ''
                }
              </div>
            </div>
            <div class="mono-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}">
              <div class="mono-progress__bar ${allCompleted ? 'mono-progress__bar--active' : 'mono-progress__bar--accent'}" style="width: ${pct}%;"></div>
            </div>
            <div class="list-items-stack">
              ${items
                .map(
                  (item) => `
                <div class="list-item ${item.isCompleted ? 'is-completed' : ''}" draggable="true" data-item-id="${item.id}" data-item-project="${escapedProj}">
                  <button type="button" class="list-item-toggle" data-action="toggle-item" data-id="${item.id}" aria-pressed="${item.isCompleted}">
                    <span class="mono-checkbox" aria-hidden="true" style="${item.isCompleted ? 'background: var(--mono-accent); border-color: var(--mono-accent);' : ''}">
                      ${item.isCompleted ? '<i class="fas fa-check" style="color: #000; font-size: 9px;"></i>' : ''}
                    </span>
                    <span class="list-item-text">${SecurityUtils.escapeHtml(item.text)}</span>
                  </button>
                  <button type="button" class="mono-btn mono-btn--sm mono-btn--icon mono-btn-ghost" data-action="delete-item" data-id="${item.id}" aria-label="Delete item" title="Delete item">
                    <i class="fas fa-times" aria-hidden="true"></i>
                  </button>
                </div>
              `
                )
                .join('')}
            </div>
          </div>
        `;
      })
      .join('');

    this._setupDragDrop();
  }

  _setupDragDrop() {
    const items = this.listsContainer.querySelectorAll('.list-item[draggable="true"]');
    let draggedId = null;
    let draggedProject = null;
    let draggedEl = null;
    let clone = null;
    let longPressTimer = null;
    let isDragging = false;

    const getItemAtPoint = (x, y) => {
      if (clone) clone.style.display = 'none';
      const el = document.elementFromPoint(x, y);
      if (clone) clone.style.display = '';
      return el ? el.closest('.list-item[data-item-id]') : null;
    };

    const reorderWithinGroup = (fromId, toId) => {
      if (fromId === toId) return;
      const fromIndex = this.state.lists.findIndex((i) => i.id === fromId);
      const toIndex = this.state.lists.findIndex((i) => i.id === toId);
      if (fromIndex === -1 || toIndex === -1) return;
      if (this.state.lists[fromIndex].project !== this.state.lists[toIndex].project) return;

      const [moved] = this.state.lists.splice(fromIndex, 1);
      this.state.lists.splice(toIndex, 0, moved);
      this.state.saveToDatabase();
      HapticUtils.tap();
      this.render();
    };

    items.forEach((item) => {
      item.addEventListener(
        'touchstart',
        (e) => {
          const touch = e.touches[0];
          longPressTimer = setTimeout(() => {
            isDragging = true;
            draggedEl = item;
            draggedId = parseInt(item.getAttribute('data-item-id'), 10);
            draggedProject = item.getAttribute('data-item-project');

            const rect = item.getBoundingClientRect();
            clone = item.cloneNode(true);
            clone.style.cssText = `
              position: fixed;
              left: ${rect.left}px;
              top: ${rect.top}px;
              width: ${item.offsetWidth}px;
              z-index: 9999;
              opacity: 0.92;
              pointer-events: none;
              border-color: var(--mono-accent);
              background: var(--mono-elevated);
            `;
            document.body.appendChild(clone);
            item.style.opacity = '0.3';
            HapticUtils.tap();
          }, 300);
        },
        { passive: true }
      );

      item.addEventListener(
        'touchmove',
        (e) => {
          clearTimeout(longPressTimer);
          if (!isDragging || !clone) return;
          e.preventDefault();
          const clientY = e.touches[0].clientY;
          clone.style.top = `${clientY - clone.offsetHeight / 2}px`;
          items.forEach((i) => i.classList.remove('drag-over'));
          const targetEl = getItemAtPoint(clone.getBoundingClientRect().left + 20, clientY);
          if (
            targetEl &&
            targetEl !== draggedEl &&
            targetEl.getAttribute('data-item-project') === draggedProject
          ) {
            targetEl.classList.add('drag-over');
          }
        },
        { passive: false }
      );

      const finishTouch = (clientY, shouldDrop) => {
        clearTimeout(longPressTimer);
        if (!isDragging) return;
        isDragging = false;
        const targetEl = shouldDrop
          ? getItemAtPoint(draggedEl.getBoundingClientRect().left + 20, clientY)
          : null;
        if (clone) {
          clone.remove();
          clone = null;
        }
        if (draggedEl) draggedEl.style.opacity = '';
        items.forEach((i) => i.classList.remove('drag-over'));

        if (targetEl && targetEl !== draggedEl) {
          const targetId = parseInt(targetEl.getAttribute('data-item-id'), 10);
          reorderWithinGroup(draggedId, targetId);
        }
        draggedEl = null;
        draggedId = null;
        draggedProject = null;
      };

      item.addEventListener('touchend', (e) => finishTouch(e.changedTouches[0].clientY, true));
      item.addEventListener('touchcancel', () => finishTouch(0, false));

      item.addEventListener('dragstart', (e) => {
        draggedId = parseInt(item.getAttribute('data-item-id'), 10);
        draggedProject = item.getAttribute('data-item-project');
        item.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
      });

      item.addEventListener('dragover', (e) => {
        e.preventDefault();
        items.forEach((i) => i.classList.remove('drag-over'));
        if (
          parseInt(item.getAttribute('data-item-id'), 10) !== draggedId &&
          item.getAttribute('data-item-project') === draggedProject
        ) {
          item.classList.add('drag-over');
        }
      });

      item.addEventListener('drop', (e) => {
        e.preventDefault();
        items.forEach((i) => i.classList.remove('drag-over'));
        const targetId = parseInt(item.getAttribute('data-item-id'), 10);
        reorderWithinGroup(draggedId, targetId);
      });

      item.addEventListener('dragend', () => {
        item.classList.remove('dragging');
        items.forEach((i) => i.classList.remove('drag-over'));
        draggedId = null;
        draggedProject = null;
      });
    });
  }

  addListItem() {
    const text = SecurityUtils.sanitizeInput(this.newListItemText.value.trim(), 200);
    const project = this.listFilterProject.value;

    if (!text) {
      Feedback.showToast('Please enter an item description.', 'error');
      return;
    }
    if (project === 'All') {
      Feedback.showToast('Select a specific project before adding an item.', 'warn');
      return;
    }

    this.state.lists.push({
      id: Date.now(),
      text,
      project,
      isCompleted: false,
      createdAt: new Date().toISOString()
    });
    this.state.saveToDatabase();

    this.newListItemText.value = '';
    this.render();
    this.callbacks.onListsChanged();
    Feedback.showToast('Item added.', 'success');
  }

  toggleListItem(id) {
    const item = this.state.lists.find((i) => i.id === id);
    if (!item) return;
    item.isCompleted = !item.isCompleted;
    this.state.saveToDatabase();
    this.render();
    this.callbacks.onListsChanged();
  }

  deleteListItem(id) {
    const index = this.state.lists.findIndex((i) => i.id === id);
    if (index === -1) return;

    const [deletedItem] = this.state.lists.splice(index, 1);
    this.state.saveToDatabase();
    this.render();
    this.callbacks.onListsChanged();
    HapticUtils.deleteFeedback();

    Feedback.showUndoToast('Item deleted', () => {
      this.state.lists.push(deletedItem);
      this.state.saveToDatabase();
      this.render();
      this.callbacks.onListsChanged();
      Feedback.showToast('Item restored!', 'success');
    });
  }

  clearCompleted(project) {
    Feedback.confirm(
      'Clear Completed',
      `Delete all completed items for "${project}"?`,
      () => {
        this.state.lists = this.state.lists.filter(
          (item) => !(item.project === project && item.isCompleted)
        );
        this.state.saveToDatabase();
        this.render();
        this.callbacks.onListsChanged();
        Feedback.showToast('Completed items cleared.', 'success');
      },
      'Clear',
      true
    );
  }

  deleteProjectGroup(project) {
    Feedback.confirm(
      'Archive Group',
      `Remove the completed "${project}" checklist group?`,
      () => {
        this.state.lists = this.state.lists.filter((item) => item.project !== project);
        this.state.saveToDatabase();
        this.render();
        this.callbacks.onListsChanged();
        Feedback.showToast('Project checklist archived.', 'info');
      },
      'Archive',
      false
    );
  }
}
