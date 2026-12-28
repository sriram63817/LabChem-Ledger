
import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Eye, EyeOff, FlaskConical, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import "./Login.css";

const Login = () => {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [showPassword, setShowPassword] = useState(false);
    const [error, setError] = useState("");

    const { login, loading } = useAuth();
    const navigate = useNavigate();

    const autoLoginTimer = useRef(null);
    const isLoggingIn = useRef(false);
    const attemptedCredentials = useRef("");

    const performLogin = async () => {
        if (isLoggingIn.current || loading) return;

        const cleanEmail = email.trim().toLowerCase();

        if (!cleanEmail || !password) return;

        const credentialsKey = `${cleanEmail}:${password}`;

        if (attemptedCredentials.current === credentialsKey) return;

        attemptedCredentials.current = credentialsKey;
        isLoggingIn.current = true;
        setError("");

        try {
            const result = await login(cleanEmail, password);

            if (result.success) {
                navigate("/dashboard", { replace: true });
            } else {
                setError(result.message || "Invalid email or password.");
            }
        } catch (err) {
            attemptedCredentials.current = "";
            setError(
                err?.response?.data?.message ||
                err?.message ||
                "Login failed. Please try again."
            );
        } finally {
            isLoggingIn.current = false;
        }
    };

    // Automatic login after both credentials are entered
    useEffect(() => {
        clearTimeout(autoLoginTimer.current);

        if (!email.trim() || !password) return;

        // Reset previous attempt when credentials change
        attemptedCredentials.current = "";

        autoLoginTimer.current = setTimeout(() => {
            performLogin();
        }, 700);

        return () => {
            clearTimeout(autoLoginTimer.current);
        };
    }, [email, password]);

    const handleSubmit = async (e) => {
        e.preventDefault();

        clearTimeout(autoLoginTimer.current);

        attemptedCredentials.current = "";
        await performLogin();
    };

    return (
        <div className="login-page">
            <div className="login-decoration decoration-one"></div>
            <div className="login-decoration decoration-two"></div>

            <div className="login-science-scene" aria-hidden="true">
                <svg className="molecule-network" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
                    <g className="molecule molecule-one">
                        <path className="molecule-bond" d="M90 190 170 145l78 45v90l-78 45-78-45zM248 190l78-45 78 45v90l-78 45-78-45M170 145v-88m156 88 76-44" />
                        <circle className="molecule-node" cx="90" cy="190" r="7"/>
                        <circle className="molecule-node" cx="170" cy="145" r="8"/>
                        <circle className="molecule-node" cx="248" cy="190" r="7"/>
                        <circle className="molecule-node" cx="248" cy="280" r="7"/>
                        <circle className="molecule-node" cx="170" cy="325" r="8"/>
                        <circle className="molecule-node" cx="92" cy="280" r="7"/>
                        <circle className="molecule-node" cx="326" cy="145" r="8"/>
                        <circle className="molecule-node" cx="402" cy="190" r="7"/>
                        <circle className="molecule-node" cx="170" cy="57" r="6"/>
                    </g>

                    <g className="molecule molecule-two">
                        <path className="molecule-bond" d="m1090 650 70-40 70 40v80l-70 40-70-40zM1230 650l70-40 70 40v80l-70 40-70-40M1160 610v-76m140 76 68-40" />
                        <circle className="molecule-node" cx="1090" cy="650" r="7"/>
                        <circle className="molecule-node" cx="1160" cy="610" r="8"/>
                        <circle className="molecule-node" cx="1230" cy="650" r="7"/>
                        <circle className="molecule-node" cx="1230" cy="730" r="7"/>
                        <circle className="molecule-node" cx="1160" cy="770" r="8"/>
                        <circle className="molecule-node" cx="1090" cy="730" r="7"/>
                        <circle className="molecule-node" cx="1300" cy="610" r="8"/>
                        <circle className="molecule-node" cx="1368" cy="650" r="7"/>
                        <circle className="molecule-node" cx="1160" cy="534" r="6"/>
                    </g>
                </svg>

                <svg className="login-flask flask-left" viewBox="0 0 140 180">
                    <defs>
                        <clipPath id="login-flask-clip-left">
                            <path d="M54 15h32v48l39 69a24 24 0 0 1-21 36H36a24 24 0 0 1-21-36l39-69z"/>
                        </clipPath>
                    </defs>
                    <path className="flask-glass" d="M54 15h32v48l39 69a24 24 0 0 1-21 36H36a24 24 0 0 1-21-36l39-69z"/>
                    <path className="flask-neck" d="M49 15h42M52 24h36"/>
                    <g clipPath="url(#login-flask-clip-left)">
                        <path className="flask-liquid-wave" d="M12 116q22-10 44 0t44 0 44 0v60H12z"/>
                        <path className="flask-liquid-wave flask-liquid-wave-back" d="M12 124q24 10 48 0t48 0 48 0v52H12z"/>
                        <circle className="flask-bubble bubble-a" cx="54" cy="144" r="3"/>
                        <circle className="flask-bubble bubble-b" cx="79" cy="153" r="2.5"/>
                        <circle className="flask-bubble bubble-c" cx="92" cy="137" r="2"/>
                    </g>
                    <path className="flask-highlight" d="m51 82-25 46a16 16 0 0 0-2 12"/>
                </svg>

                <svg className="login-flask flask-right" viewBox="0 0 140 180">
                    <defs>
                        <clipPath id="login-flask-clip-right">
                            <path d="M54 15h32v48l39 69a24 24 0 0 1-21 36H36a24 24 0 0 1-21-36l39-69z"/>
                        </clipPath>
                    </defs>
                    <path className="flask-glass" d="M54 15h32v48l39 69a24 24 0 0 1-21 36H36a24 24 0 0 1-21-36l39-69z"/>
                    <path className="flask-neck" d="M49 15h42M52 24h36"/>
                    <g clipPath="url(#login-flask-clip-right)">
                        <path className="flask-liquid-wave" d="M12 116q22-10 44 0t44 0 44 0v60H12z"/>
                        <path className="flask-liquid-wave flask-liquid-wave-back" d="M12 124q24 10 48 0t48 0 48 0v52H12z"/>
                        <circle className="flask-bubble bubble-a" cx="54" cy="144" r="3"/>
                        <circle className="flask-bubble bubble-b" cx="79" cy="153" r="2.5"/>
                        <circle className="flask-bubble bubble-c" cx="92" cy="137" r="2"/>
                    </g>
                    <path className="flask-highlight" d="m51 82-25 46a16 16 0 0 0-2 12"/>
                </svg>

                <div className="login-particles">
                    {Array.from({ length: 22 }, (_, index) => (
                        <i
                            key={index}
                            style={{
                                "--x": `${(index * 47 + 7) % 97}%`,
                                "--y": `${(index * 61 + 13) % 92}%`,
                                "--dx": `${(index % 2 ? 1 : -1) * (12 + index % 20)}px`,
                                "--dy": `${-18 - index % 35}px`,
                                "--delay": `${-(index % 13)}s`,
                                "--duration": `${9 + index % 12}s`
                            }}
                        />
                    ))}
                </div>
            </div>

            <div className="login-bubbles" aria-hidden="true">
                {[[60,5,14],[28,18,9],[90,34,18],[40,52,11],[70,70,15],[34,86,10]].map(([s,x,d]) => (
                    <i key={x} style={{
                        "--s": s + "px",
                        "--x": x + "%",
                        "--d": d + "s"
                    }} />
                ))}
            </div>

            <div className="login-container">

                <motion.div
                    className="login-brand"
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                >
                    <motion.div
                        className="brand-icon-motion"
                        initial={{ opacity: 0, scale: 0.7, rotate: -12 }}
                        animate={{ opacity: 1, scale: 1, rotate: 0 }}
                        transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                    >
                        <div className="brand-icon">
                            <FlaskConical size={32} />
                        </div>
                    </motion.div>

                    <h1>LabChem Ledger</h1>
                    <p>Laboratory Chemical Safety Management</p>
                </motion.div>

                <motion.div
                    className="login-card-motion"
                    initial={{ opacity: 0, x: 70 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.8, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
                >
                    <div className="login-card">
                        <div className="login-heading">
                            <h2>Welcome Back</h2>
                            <p>Sign in to access your laboratory workspace.</p>
                        </div>

                        <form onSubmit={handleSubmit}>

                            <div className="form-group">
                                <label>Email Address</label>
                                <input
                                    type="email"
                                    placeholder="Enter your email"
                                    value={email}
                                    onChange={(e) => setEmail(e.target.value)}
                                    autoComplete="username"
                                    required
                                />
                            </div>

                            <div className="form-group">
                                <label>Password</label>

                                <div className="password-wrapper">
                                    <input
                                        type={showPassword ? "text" : "password"}
                                        placeholder="Enter your password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        autoComplete="current-password"
                                        required
                                    />

                                    <button
                                        type="button"
                                        className="password-toggle"
                                        onClick={() => setShowPassword(!showPassword)}
                                    >
                                        {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                                    </button>
                                </div>
                            </div>

                            {error && (
                                <div className="login-error">
                                    {error}
                                </div>
                            )}

                            <button
                                type="submit"
                                className="login-button"
                                disabled={loading}
                            >
                                <span className="login-button-label">
                                    {loading ? "Signing in..." : "Sign In"}
                                </span>
                            </button>

                        </form>

                        <div className="login-security">
                            <ShieldCheck size={17} />
                            <span>Secure Authorized Access Only</span>
                        </div>
                    </div>
                </motion.div>

                <p className="login-footer">
                    © 2026 LabChem Ledger. All rights reserved.
                </p>

            </div>
        </div>
    );
};

export default Login;
