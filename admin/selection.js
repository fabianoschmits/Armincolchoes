export function createPageSelection() {
  let context;
  let visible = [];
  const selected = new Set();
  return {
    setContext(nextContext, pageIds) {
      if (nextContext !== context) selected.clear();
      context = nextContext;
      visible = [...new Set(pageIds)];
      for (const id of selected) if (!visible.includes(id)) selected.delete(id);
    },
    toggle(id, checked) {
      if (!visible.includes(id)) return;
      if (checked) selected.add(id);
      else selected.delete(id);
    },
    togglePage(checked) {
      selected.clear();
      if (checked) for (const id of visible) selected.add(id);
    },
    remove(ids) {
      for (const id of ids) selected.delete(id);
    },
    confirmation(products) {
      const names = new Map(products.map(p => [p.id, p.name]));
      return visible.filter(id => selected.has(id) && names.has(id)).map(id => ({ id, name: names.get(id) }));
    },
    snapshot() {
      const ids = visible.filter(id => selected.has(id));
      const count = ids.length;
      return { ids, count, checked: visible.length > 0 && count === visible.length, indeterminate: count > 0 && count < visible.length };
    },
  };
}
