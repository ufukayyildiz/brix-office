// Use the same worksheet page setup that the editor, preview, PDF and printer use.
const modes = {
  normal: { scale: 100 },
  width: { fitTo: { width: 1, height: 0 } },
  page: { fitTo: { width: 1, height: 1 } },
};

function scalingMode(setup) {
  if (!setup.fitToPage) return setup.scale === 100 ? 'normal' : 'custom';
  if (setup.fitToWidth !== 1) return 'custom';
  if (setup.fitToHeight === 0) return 'width';
  if (setup.fitToHeight === 1) return 'page';
  return 'custom';
}

export function adaptSheetPrintScale(doc, { t }) {
  const view = doc.office.view;
  if (typeof view.setPageSetup !== 'function' || typeof view.printPreview !== 'function') {
    return { refresh() {}, destroy() {} };
  }

  const originalPreview = view.printPreview;
  const originalSetup = view.setPageSetup;
  let openedSheet;
  let select;
  let scope;

  function selectedSheets() {
    const sheets = view.workbook.sheets;
    if (view.getPrintPreviewState()?.sheets === 'all') {
      return sheets.flatMap((sheet, index) => sheet.kind === 'worksheet' && sheet.state === 'visible' ? [index] : []);
    }
    const index = sheets.indexOf(openedSheet);
    const active = index < 0 ? view.activeSheet : index;
    return sheets[active]?.kind === 'worksheet' ? [active] : [];
  }

  function refresh() {
    if (!select?.isConnected) return;
    const sheets = selectedSheets();
    const settings = sheets.map(index => scalingMode(view.pageSetup(index)));
    const mode = settings.length && settings.every(value => value === settings[0]) ? settings[0] : 'custom';
    for (const option of select.options) option.textContent = t(`sheetScale${option.value[0].toUpperCase()}${option.value.slice(1)}`);
    select.setAttribute('aria-label', t('sheetScaleLabel'));
    select.title = t('sheetScaleHint');
    select.value = mode;
    select.disabled = view.readOnly || sheets.length === 0;
  }

  function change() {
    const patch = modes[select.value];
    if (!patch) return;
    for (const index of selectedSheets()) view.setPageSetup(patch, index);
    refresh();
  }

  function mount() {
    const bar = doc.element.querySelector('.bym-preview-bar');
    if (!bar || bar.contains(select)) return;
    select = document.createElement('select');
    select.className = 'office-print-scale';
    for (const mode of ['custom', 'normal', 'width', 'page']) {
      const option = document.createElement('option');
      option.value = mode;
      option.disabled = mode === 'custom';
      select.append(option);
    }
    select.addEventListener('change', change);
    // The engine handles Tab/Escape and printing. Keep normal select navigation local.
    select.addEventListener('keydown', event => {
      if (!['Tab', 'Escape'].includes(event.key) && !event.metaKey && !event.ctrlKey) event.stopPropagation();
    });
    scope = bar.querySelector('.bym-preview-sheets');
    scope?.addEventListener('change', refresh);
    scope?.after(select);
    refresh();
  }

  view.printPreview = function (options) {
    if (!view.previewing) openedSheet = view.workbook.sheets[view.activeSheet];
    const result = originalPreview.call(view, options);
    if (result) { mount(); refresh(); }
    return result;
  };

  view.setPageSetup = function (...args) {
    const result = originalSetup.apply(view, args);
    refresh();
    return result;
  };

  return {
    refresh,
    destroy() {
      scope?.removeEventListener('change', refresh);
      select?.remove();
      view.printPreview = originalPreview;
      view.setPageSetup = originalSetup;
    },
  };
}
