import { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Info, Music2, ShieldCheck } from 'lucide-react';
import './login.css';
import './VerifyOTP.css';

export default function VerifyOTP() {
  const location = useLocation();
  const email = location.state?.email;
  const [otp, setOtp] = useState(Array(6).fill(''));
  const [error, setError] = useState('');
  const otpInputs = useRef([]);

  const handleSubmit = (event) => {
    event.preventDefault();
    setError('');

    if (otp.some((digit) => !digit)) {
      setError('Vui lòng nhập mã xác thực gồm 6 chữ số.');
      return;
    }

    setError(
      'Chức năng xác thực mã chưa được kết nối với backend. Vui lòng tích hợp API trước khi sử dụng.',
    );
  };

  const handleOtpChange = (event, index) => {
    const digits = event.target.value.replace(/\D/g, '');
    if (!digits) {
      setOtp((previousOtp) =>
        previousOtp.map((digit, digitIndex) => (digitIndex === index ? '' : digit)),
      );
      setError('');
      return;
    }

    const insertedDigits = digits.slice(0, 6 - index).split('');
    setOtp((previousOtp) => {
      const nextOtp = [...previousOtp];
      insertedDigits.forEach((digit, digitIndex) => {
        nextOtp[index + digitIndex] = digit;
      });
      return nextOtp;
    });
    otpInputs.current[Math.min(index + insertedDigits.length, 5)]?.focus();
    setError('');
  };

  const handleOtpKeyDown = (event, index) => {
    if (event.key === 'Backspace' && !otp[index] && index > 0) {
      otpInputs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowLeft' && index > 0) {
      otpInputs.current[index - 1]?.focus();
    } else if (event.key === 'ArrowRight' && index < 5) {
      otpInputs.current[index + 1]?.focus();
    }
  };

  const handleOtpPaste = (event) => {
    const digits = event.clipboardData.getData('text').replace(/\D/g, '');
    if (!digits) {
      return;
    }

    event.preventDefault();
    const pastedOtp = digits.slice(0, 6).split('');
    setOtp([...pastedOtp, ...Array(6 - pastedOtp.length).fill('')]);
    otpInputs.current[Math.min(pastedOtp.length, 5)]?.focus();
    setError('');
  };

  return (
    <main className="login-page verify-otp-page">
      <div className="login-overlay" />
      <div className="login-decoration login-decoration-top" />
      <div className="login-decoration login-decoration-bottom" />

      <section className="login-content">
        <header className="brand">
          <div className="brand-icon">
            <Music2
              size={31}
              strokeWidth={2}
            />
          </div>
          <h1 className="brand-name">PIANOBEAUTY</h1>
          <div className="brand-subtitle">MANAGEMENT SYSTEM</div>
        </header>

        <section className="login-card verify-otp-card">
          <div className="verify-otp-heading-icon">
            <ShieldCheck size={26} />
          </div>

          <div className="login-heading">
            <h2>XÁC THỰC OTP</h2>
            <p>
              Nhập mã xác thực gồm 6 chữ số
              {email ? (
                <>
                  {' '}
                  được gửi đến <strong>{email}</strong>
                </>
              ) : (
                ' được gửi đến email đã đăng ký của bạn'
              )}
              .
            </p>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="otp-digit-0">MÃ XÁC THỰC</label>
              <div
                className="verify-otp-inputs"
                role="group"
                aria-label="Mã xác thực gồm 6 chữ số"
                aria-describedby={error ? 'otp-error' : 'otp-help'}
                onPaste={handleOtpPaste}
              >
                {otp.map((digit, index) => (
                  <input
                    key={index}
                    ref={(element) => {
                      otpInputs.current[index] = element;
                    }}
                    id={`otp-digit-${index}`}
                    type="text"
                    inputMode="numeric"
                    autoComplete={index === 0 ? 'one-time-code' : 'off'}
                    aria-label={`Chữ số ${index + 1}`}
                    value={digit}
                    onChange={(event) => handleOtpChange(event, index)}
                    onKeyDown={(event) => handleOtpKeyDown(event, index)}
                    maxLength={6}
                    autoFocus={index === 0}
                  />
                ))}
              </div>
              <p
                className="verify-otp-help"
                id="otp-help"
              >
                Mã xác thực có hiệu lực trong thời gian giới hạn.
              </p>
            </div>

            {error && (
              <div
                className="login-error verify-otp-error"
                id="otp-error"
                role="alert"
              >
                <Info size={17} />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="login-button"
            >
              <span>XÁC NHẬN MÃ</span>
              <ArrowRight size={20} />
            </button>
          </form>

          <Link
            to="/forgot-password"
            className="verify-otp-resend"
          >
            Chưa nhận được mã? Gửi lại mã
          </Link>

          <Link
            to="/login"
            className="back-home verify-otp-back back-action-button"
          >
            <ArrowLeft size={17} />
            <span>Quay lại</span>
          </Link>
        </section>
      </section>
    </main>
  );
}
