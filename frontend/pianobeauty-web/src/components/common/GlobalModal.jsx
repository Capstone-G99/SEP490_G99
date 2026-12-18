import { useState, useEffect, useRef } from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, HelpCircle, Info, X } from 'lucide-react';
import { registerModalHandler } from '../../services/modalService';
import './GlobalModal.css';

export default function GlobalModal() {
  const [modalData, setModalData] = useState(null);
  const [inputValue, setInputValue] = useState('');
  const [inputError, setInputError] = useState('');

  const inputRef = useRef(null);
  const inputValueRef = useRef('');
  const confirmBtnRef = useRef(null);

  useEffect(() => {
    const unregister = registerModalHandler((data) => {
      setModalData(data);
      const defaultValue = data.defaultValue || '';
      inputValueRef.current = defaultValue;
      setInputValue(defaultValue);
      setInputError('');
    });
    return unregister;
  }, []);

  useEffect(() => {
    if (!modalData) {
      return;
    }

    // Auto focus
    const timer = setTimeout(() => {
      if (modalData.type === 'prompt' && inputRef.current) {
        inputRef.current.focus();
        inputRef.current.select();
      } else if (confirmBtnRef.current) {
        confirmBtnRef.current.focus();
      }
    }, 50);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleCancel();
      } else if (e.key === 'Enter') {
        if (modalData.type === 'prompt') {
          if (modalData.inputType === 'textarea' && !e.ctrlKey && !e.metaKey) {
            // In textarea, regular enter creates newline, Ctrl+Enter submits
            return;
          }
          e.preventDefault();
          handleConfirm();
        } else {
          e.preventDefault();
          handleConfirm();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [modalData]);

  if (!modalData) {
    return null;
  }

  const handleCancel = () => {
    if (!modalData) {
      return;
    }
    const { resolve, type } = modalData;
    setModalData(null);
    if (resolve) {
      if (type === 'confirm') {
        resolve(false);
      } else if (type === 'prompt') {
        resolve(null);
      } else {
        resolve(true);
      }
    }
  };

  const handleConfirm = () => {
    if (!modalData) {
      return;
    }
    const { resolve, type, required } = modalData;

    if (type === 'prompt') {
      const val = inputValueRef.current.trim();
      if (required && !val) {
        setInputError('Vui lòng nhập nội dung trước khi xác nhận.');
        return;
      }
      setModalData(null);
      if (resolve) {
        resolve(val);
      }
      return;
    }

    setModalData(null);
    if (resolve) {
      if (type === 'confirm') {
        resolve(true);
      } else {
        resolve(true);
      }
    }
  };

  const renderIcon = () => {
    const size = 22;
    const variant = modalData.variant || 'info';

    switch (variant) {
      case 'danger':
        return <AlertCircle size={size} />;
      case 'warning':
        return <AlertTriangle size={size} />;
      case 'success':
        return <CheckCircle2 size={size} />;
      case 'primary':
        return modalData.type === 'confirm' ? <HelpCircle size={size} /> : <Info size={size} />;
      case 'info':
      default:
        return <Info size={size} />;
    }
  };

  const variantClass = modalData.variant || 'info';

  return (
    <div
      className="pb-global-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          handleCancel();
        }
      }}
    >
      <div
        className="pb-global-modal-box"
        role="dialog"
        aria-modal="true"
      >
        {/* Header */}
        <div className="pb-global-modal-header">
          <div className="pb-global-modal-header-left">
            <div className={`pb-global-modal-icon-badge ${variantClass}`}>{renderIcon()}</div>
            <h3 className="pb-global-modal-title">{modalData.title}</h3>
          </div>
          <button
            type="button"
            className="pb-global-modal-close"
            onClick={handleCancel}
            title="Đóng"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <div className="pb-global-modal-body">
          {modalData.message && <div className="pb-global-modal-message">{modalData.message}</div>}

          {modalData.type === 'prompt' && (
            <div className="pb-global-modal-input-group">
              {modalData.inputType === 'textarea' ? (
                <textarea
                  ref={inputRef}
                  className="pb-global-modal-textarea"
                  rows={3}
                  value={inputValue}
                  placeholder={modalData.placeholder}
                  onChange={(e) => {
                    inputValueRef.current = e.target.value;
                    setInputValue(e.target.value);
                    if (inputError) {
                      setInputError('');
                    }
                  }}
                />
              ) : (
                <input
                  ref={inputRef}
                  type="text"
                  className="pb-global-modal-input"
                  value={inputValue}
                  placeholder={modalData.placeholder}
                  onChange={(e) => {
                    inputValueRef.current = e.target.value;
                    setInputValue(e.target.value);
                    if (inputError) {
                      setInputError('');
                    }
                  }}
                />
              )}
              {inputError && <span className="pb-global-modal-input-error">{inputError}</span>}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pb-global-modal-footer">
          {modalData.type !== 'alert' && (
            <button
              type="button"
              className={`pb-global-modal-btn secondary${modalData.cancelText === 'Quay lại' ? ' back-action-button' : ''}`}
              onClick={handleCancel}
            >
              {modalData.cancelText || 'Hủy'}
            </button>
          )}
          <button
            ref={confirmBtnRef}
            type="button"
            className={`pb-global-modal-btn ${variantClass}`}
            onClick={handleConfirm}
          >
            {modalData.confirmText || (modalData.type === 'alert' ? 'Đóng' : 'Xác nhận')}
          </button>
        </div>
      </div>
    </div>
  );
}
