/**
 * Global Modal Dialog Service
 * Replaces native browser alert(), confirm(), prompt() dialogs
 * to eliminate "localhost cho biết" popups across Piano Beauty.
 */

let modalHandler = null;

export const registerModalHandler = (handler) => {
  modalHandler = handler;
  return () => {
    if (modalHandler === handler) {
      modalHandler = null;
    }
  };
};

/**
 * Dispatch modal request to the registered GlobalModal component
 * @param {Object} options
 * @returns {Promise<any>}
 */
export const openModal = (options) => {
  return new Promise((resolve) => {
    if (!modalHandler) {
      console.warn('[modalService] GlobalModal is not mounted yet. Auto-resolving.');
      resolve(options.type === 'confirm' ? false : options.type === 'prompt' ? null : true);
      return;
    }
    modalHandler({
      ...options,
      resolve,
    });
  });
};

/**
 * Auto-detect variant based on message text if not explicitly specified
 */
const detectVariant = (type, message, title = '') => {
  const text = `${title} ${message}`.toLowerCase();
  if (
    text.includes('xóa') ||
    text.includes('hủy') ||
    text.includes('từ chối') ||
    text.includes('lỗi') ||
    text.includes('thất bại')
  ) {
    return 'danger';
  }
  if (text.includes('cảnh báo') || text.includes('chú ý') || text.includes('lưu ý')) {
    return 'warning';
  }
  if (
    text.includes('thành công') ||
    text.includes('hoàn tất') ||
    text.includes('đã lưu') ||
    text.includes('đã gửi')
  ) {
    return 'success';
  }
  return type === 'confirm' ? 'primary' : 'info';
};

export const modal = {
  /**
   * Alert dialog - shows message with OK / Đóng button
   * @param {string|Object} messageOrConfig
   * @param {string} [title]
   * @param {Object} [options]
   */
  alert(messageOrConfig, title = 'Thông báo', options = {}) {
    let config = {};
    if (typeof messageOrConfig === 'object' && messageOrConfig !== null) {
      config = { ...messageOrConfig };
    } else {
      config = {
        message: String(messageOrConfig || ''),
        title,
        ...options,
      };
    }

    const variant = config.variant || detectVariant('alert', config.message, config.title);

    return openModal({
      type: 'alert',
      title:
        config.title ||
        (variant === 'danger' ? 'Lỗi' : variant === 'warning' ? 'Cảnh báo' : 'Thông báo'),
      message: config.message || '',
      confirmText: config.confirmText || 'Đóng',
      variant,
      ...config,
    });
  },

  /**
   * Confirm dialog - returns Promise<boolean> (true if confirmed, false if cancelled)
   * @param {string|Object} messageOrConfig
   * @param {string} [title]
   * @param {Object} [options]
   */
  confirm(messageOrConfig, title = 'Xác nhận', options = {}) {
    let config = {};
    if (typeof messageOrConfig === 'object' && messageOrConfig !== null) {
      config = { ...messageOrConfig };
    } else {
      config = {
        message: String(messageOrConfig || ''),
        title,
        ...options,
      };
    }

    const variant = config.variant || detectVariant('confirm', config.message, config.title);

    return openModal({
      type: 'confirm',
      title: config.title || (variant === 'danger' ? 'Xác nhận thao tác' : 'Xác nhận'),
      message: config.message || '',
      confirmText: config.confirmText || 'Xác nhận',
      cancelText: config.cancelText || 'Hủy',
      variant,
      ...config,
    });
  },

  /**
   * Prompt dialog - returns Promise<string|null> (entered string or null if cancelled)
   * @param {string|Object} messageOrConfig
   * @param {string} [defaultValue]
   * @param {string} [title]
   * @param {Object} [options]
   */
  prompt(messageOrConfig, defaultValue = '', title = 'Nhập thông tin', options = {}) {
    let config = {};
    if (typeof messageOrConfig === 'object' && messageOrConfig !== null) {
      config = { ...messageOrConfig };
    } else {
      config = {
        message: String(messageOrConfig || ''),
        defaultValue: typeof defaultValue === 'string' ? defaultValue : '',
        title: typeof title === 'string' ? title : 'Nhập thông tin',
        ...options,
      };
    }

    const variant = config.variant || detectVariant('prompt', config.message, config.title);

    return openModal({
      type: 'prompt',
      title: config.title || 'Nhập thông tin',
      message: config.message || '',
      defaultValue: config.defaultValue || '',
      placeholder: config.placeholder || 'Nhập nội dung tại đây...',
      confirmText: config.confirmText || 'Xác nhận',
      cancelText: config.cancelText || 'Hủy',
      variant,
      required: config.required || false,
      inputType: config.inputType || 'textarea',
      ...config,
    });
  },
};

// Global polyfill/safety net for window.alert so even untracked calls won't show "localhost cho biết"
if (typeof window !== 'undefined') {
  window.$modal = modal;
  window.alert = (msg) => {
    modal.alert(msg);
  };
}

export default modal;
