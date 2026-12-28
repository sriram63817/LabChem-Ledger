import { Suspense, lazy } from "react";
import { Routes, Route, Navigate } from "react-router-dom";

import Login from "../pages/Login";
import SafetyManagement from "../pages/SafetyManagement";
import DocumentManagement from "../pages/DocumentManagement";
import AlertsManagement from "../pages/AlertsManagement";
const ReportsManagement = lazy(() => import("../pages/ReportsManagement"));
const UserManagement = lazy(() => import("../pages/UserManagement"));
const AuditLogs = lazy(() => import("../pages/AuditLogs"));
const ChemicalManagement = lazy(() => import("../pages/ChemicalManagement"));
const UsageManagement = lazy(() => import("../pages/UsageManagement"));
const DisposalManagement = lazy(() => import("../pages/DisposalManagement"));
const AutomationManagement = lazy(() => import("../pages/AutomationManagement"));
const Support = lazy(() => import("../pages/Support"));
const BackupManagement = lazy(() => import("../pages/BackupManagement"));
const EnterpriseDashboard = lazy(() => import("../pages/EnterpriseDashboard"));
import EnterpriseLayout from "../components/EnterpriseLayout";

import ProtectedRoute from "./ProtectedRoute";
import RoleRoute from "./RoleRoute";

const loadingFallback = <div className="page loading-state"><div className="skeleton-line wide"/><div className="skeleton-line"/><div className="skeleton-line short"/></div>;
const withLoading = (element) => <Suspense fallback={loadingFallback}>{element}</Suspense>;

const AppRoutes = () => {
    return (
        <Routes>
            <Route path="/login" element={<Login />} />

            <Route element={<ProtectedRoute />}>
                <Route element={<EnterpriseLayout />}>
                    <Route path="/dashboard" element={withLoading(<EnterpriseDashboard />)} />
                    <Route path="/sds" element={<Navigate to="/documents" replace />} />
                    <Route path="/logs" element={<Navigate to="/audit-logs" replace />} />
                    <Route path="/support" element={withLoading(<Support />)} />

                    {/* Safety Management */}
                    <Route path="/safety" element={<SafetyManagement />} />

                    {/* Document Management */}
                    <Route path="/documents" element={<DocumentManagement />} />

                    {/* Laboratory Alerts */}
                    <Route path="/alerts" element={<AlertsManagement />} />

                    {/* Admin Only */}
                    <Route element={<RoleRoute allowedRoles={["admin"]} />}>
                        <Route path="/users" element={withLoading(<UserManagement />)} />
                        <Route path="/audit-logs" element={withLoading(<AuditLogs />)} />
                        <Route path="/backups" element={withLoading(<BackupManagement />)} />
                    </Route>

                    {/* Chemical and batch workspace */}
                    <Route element={<RoleRoute allowedRoles={["admin"]} />}>
                        <Route path="/chemicals" element={withLoading(<ChemicalManagement />)} />
                        <Route path="/batches" element={<Navigate to="/chemicals" replace />} />
                    </Route>

                    {/* Usage Management */}
                    <Route element={<RoleRoute allowedRoles={["admin", "lab_staff"]} />}>
                        <Route path="/usage" element={withLoading(<UsageManagement />)} />
                    </Route>

                    {/* Disposal Management */}
                    <Route element={
                        <RoleRoute allowedRoles={[
                            "admin",
                            "lab_staff",
                            "safety_officer"
                        ]} />
                    }>
                        <Route path="/disposals" element={withLoading(<DisposalManagement />)} />
                    </Route>

                    {/* Automation */}
                    <Route element={<RoleRoute allowedRoles={["admin", "safety_officer"]} />}>
                        <Route path="/automation" element={withLoading(<AutomationManagement />)} />
                    </Route>

                    {/* Reports are administered by Admin only */}
                    <Route element={<RoleRoute allowedRoles={["admin"]} />}>
                        <Route path="/reports" element={withLoading(<ReportsManagement />)} />
                    </Route>
                </Route>
            </Route>

            <Route
                path="/"
                element={<Navigate to="/dashboard" replace />}
            />

            <Route
                path="*"
                element={<Navigate to="/dashboard" replace />}
            />
        </Routes>
    );
};

export default AppRoutes;
