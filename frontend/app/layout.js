import './globals.css';

export const metadata = {
    title: 'AI Store System — Dashboard',
    description: 'AI-powered ecommerce store simulator with Ollama LLMs',
};

const navItems = [
    { href: '/', label: 'Dashboard', icon: '📊' },
    { href: '/customers', label: 'Customers', icon: '👤' },
    { href: '/products', label: 'Products', icon: '📦' },
    { href: '/orders', label: 'Orders', icon: '🛒' },
    { href: '/simulator', label: 'Simulator', icon: '🎮' },
];

export default function RootLayout({ children }) {
    return (
        <html lang="en">
            <body className="min-h-screen bg-[#0a0a14]">
                <div className="flex min-h-screen">
                    {/* Sidebar */}
                    <aside className="w-72 fixed top-0 left-0 h-full glass-card rounded-none border-r border-white/5 z-50 flex flex-col">
                        {/* Logo */}
                        <div className="p-6 border-b border-white/5">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-gradient-brand flex items-center justify-center text-xl font-bold">
                                    🤖
                                </div>
                                <div>
                                    <h1 className="text-lg font-bold gradient-text">AI Store</h1>
                                    <p className="text-xs text-gray-500">Powered by Ollama</p>
                                </div>
                            </div>
                        </div>

                        {/* Navigation */}
                        <nav className="flex-1 p-4 space-y-1">
                            {navItems.map((item) => (
                                <a
                                    key={item.href}
                                    href={item.href}
                                    className="flex items-center gap-3 px-4 py-3 rounded-xl text-gray-400 hover:text-white hover:bg-white/5 transition-all duration-200 group"
                                >
                                    <span className="text-lg group-hover:scale-110 transition-transform">{item.icon}</span>
                                    <span className="font-medium text-sm">{item.label}</span>
                                </a>
                            ))}
                        </nav>

                        {/* Footer */}
                        <div className="p-4 border-t border-white/5">
                            <div className="glass-card p-4 text-center">
                                <p className="text-xs text-gray-500">System Status</p>
                                <div className="flex items-center justify-center gap-2 mt-2">
                                    <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span>
                                    <span className="text-xs text-green-400 font-medium">All Systems Online</span>
                                </div>
                            </div>
                        </div>
                    </aside>

                    {/* Main Content */}
                    <main className="flex-1 ml-72">
                        {/* Header */}
                        <header className="sticky top-0 z-40 glass-card rounded-none border-b border-white/5 px-8 py-4">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h2 className="text-lg font-semibold text-white">Welcome Back</h2>
                                    <p className="text-sm text-gray-500">Monitor your AI-powered store in real-time</p>
                                </div>
                                <div className="flex items-center gap-4">
                                    <div className="glass-card px-4 py-2 text-sm text-gray-400 flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-green-400"></span>
                                        Ollama Connected
                                    </div>
                                </div>
                            </div>
                        </header>

                        {/* Page Content */}
                        <div className="p-8">
                            {children}
                        </div>
                    </main>
                </div>
            </body>
        </html>
    );
}
