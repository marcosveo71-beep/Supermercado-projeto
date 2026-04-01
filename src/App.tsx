import React, { useState, useEffect } from 'react';
import { 
  ShoppingCart, Search, Plus, Bell, Home, Tag, User, ChevronRight, Trash2, Minus,
  MapPin, CreditCard, Settings, HelpCircle, Calendar, ClipboardList, List, ShieldCheck, Globe, MessageSquare, Info, Award,
  Milk, Wine, Apple, Beef, Moon, Sun, X, ArrowLeft, CheckCircle, Clock, Wallet, QrCode, LogOut, LogIn, Share, Heart, Store,
  Cloud, CloudRain, Snowflake, CloudLightning, Pencil
} from 'lucide-react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, addDoc, getDoc, query, where } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { auth, db, storage, googleProvider, handleFirestoreError, OperationType } from './firebase';
import { categories } from './data';
import { Product, CartItem } from './types';

const brands = [
  { id: '1', name: 'Nestlé', bgColor: 'bg-[#005cb9]', textColor: 'text-white', shortName: 'Nestlé', font: 'font-serif italic' },
  { id: '2', name: 'Coca-Cola', bgColor: 'bg-[#f40009]', textColor: 'text-white', shortName: 'Coca-Cola', font: 'font-serif italic' },
  { id: '3', name: 'Unilever', bgColor: 'bg-white dark:bg-gray-800', textColor: 'text-[#005cb9] dark:text-blue-400', shortName: 'Unilever', font: 'font-sans' },
  { id: '4', name: 'AMBEV', bgColor: 'bg-[#002b7f]', textColor: 'text-white', shortName: 'ambev', font: 'font-sans font-black' },
  { id: '5', name: 'JBS', bgColor: 'bg-white dark:bg-gray-800', textColor: 'text-red-700 dark:text-red-400', shortName: 'JBS', font: 'font-serif' },
  { id: '6', name: 'BRF', bgColor: 'bg-gradient-to-br from-orange-400 to-red-500', textColor: 'text-white', shortName: 'brf', font: 'font-sans font-bold' },
];

const offerCategories = [
  { id: 'oc1', name: 'Mercearia', icon: <ShoppingCart className="w-6 h-6" />, bgColor: 'bg-orange-100 dark:bg-orange-900/30', borderColor: 'border-orange-200 dark:border-orange-800/50', color: 'text-orange-600 dark:text-orange-400' },
  { id: 'oc2', name: 'Laticínios', icon: <Milk className="w-6 h-6" />, bgColor: 'bg-blue-100 dark:bg-blue-900/30', borderColor: 'border-blue-200 dark:border-blue-800/50', color: 'text-blue-600 dark:text-blue-400' },
  { id: 'oc3', name: 'Bebidas', icon: <Wine className="w-6 h-6" />, bgColor: 'bg-gray-100 dark:bg-gray-800', borderColor: 'border-gray-200 dark:border-gray-700', color: 'text-gray-600 dark:text-gray-300' },
  { id: 'oc4', name: 'Hortifruti', icon: <Apple className="w-6 h-6" />, bgColor: 'bg-green-100 dark:bg-green-900/30', borderColor: 'border-green-200 dark:border-green-800/50', color: 'text-green-600 dark:text-green-400' },
  { id: 'oc5', name: 'Carnes', icon: <Beef className="w-6 h-6" />, bgColor: 'bg-red-100 dark:bg-red-900/30', borderColor: 'border-red-200 dark:border-red-800/50', color: 'text-red-600 dark:text-red-400' },
];

const compressImage = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target?.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        
        let hasTransparency = false;
        
        if (ctx) {
          // Draw image first to check for transparency
          ctx.drawImage(img, 0, 0, width, height);
          
          // Check if the image has transparent pixels
          try {
            const imageData = ctx.getImageData(0, 0, width, height);
            const data = imageData.data;
            for (let i = 3; i < data.length; i += 4) {
              if (data[i] < 255) {
                hasTransparency = true;
                break;
              }
            }
          } catch (e) {
            // If getImageData fails (e.g. CORS), assume it might have transparency if it's a PNG
            hasTransparency = file.type === 'image/png';
          }

          // If no transparency, we can safely add a white background and use WebP/JPEG
          if (!hasTransparency) {
            // Clear and redraw with white background
            ctx.clearRect(0, 0, width, height);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, width, height);
            ctx.drawImage(img, 0, 0, width, height);
          }
        }

        // Use PNG if it actually has transparency, otherwise WebP for better compression
        const outputType = hasTransparency ? 'image/png' : 'image/webp';
        const quality = hasTransparency ? undefined : 0.8;
        const dataUrl = canvas.toDataURL(outputType, quality);
        resolve(dataUrl);
      };
      img.onerror = (error) => reject(error);
    };
    reader.onerror = (error) => reject(error);
  });
};

export default function App() {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [activeTab, setActiveTab] = useState('home');
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000); // Update every minute
    return () => clearInterval(timer);
  }, []);

  const formatTimeText = () => {
    const hour = currentTime.getHours();
    const minute = currentTime.getMinutes();
    
    let period = 'da noite';
    if (hour >= 0 && hour < 6) period = 'da madrugada';
    else if (hour >= 6 && hour < 12) period = 'da manhã';
    else if (hour >= 12 && hour < 18) period = 'da tarde';
    
    let displayHour = hour % 12;
    if (displayHour === 0) displayHour = 12;
    
    const minStr = minute < 10 ? `0${minute}` : minute;
    const verb = (displayHour === 1 && minute === 0) ? 'é' : 'são';
    
    return `Agora ${verb} ${displayHour}:${minStr} ${period}`;
  };

  const [isDarkMode, setIsDarkMode] = useState(() => {
    const saved = localStorage.getItem('darkMode');
    return saved ? JSON.parse(saved) : false;
  });
  
  useEffect(() => {
    localStorage.setItem('darkMode', JSON.stringify(isDarkMode));
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDarkMode]);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [selectedProductQuantity, setSelectedProductQuantity] = useState(1);

  useEffect(() => {
    if (selectedProduct) {
      setSelectedProductQuantity(1);
    }
  }, [selectedProduct]);

  const [paymentMethod, setPaymentMethod] = useState<string>('credit_card');
  const [orderSuccess, setOrderSuccess] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFilter, setSearchFilter] = useState<{type: 'category' | 'brand' | null, value: string | null}>({type: null, value: null});
  const [activeBanner, setActiveBanner] = useState(0);

  // Admin State
  const [appProducts, setAppProducts] = useState<any[]>([]);
  const [appOfferProducts, setAppOfferProducts] = useState<any[]>([]);
  const [appBanners, setAppBanners] = useState<any[]>([]);
  const [adminOrders, setAdminOrders] = useState<any[]>([]);
  const [adminTab, setAdminTab] = useState<'dashboard' | 'products' | 'offers' | 'orders' | 'banners'>('dashboard');
  const [adminOrderFilter, setAdminOrderFilter] = useState<'all' | 'pending' | 'approved' | 'delivered'>('all');
  const [adminModal, setAdminModal] = useState<{isOpen: boolean, type: 'product'|'offer'|'banner'|null, action: 'add'|'edit', data: any}>({isOpen: false, type: null, action: 'add', data: null});
  const [confirmModal, setConfirmModal] = useState<{isOpen: boolean, message: string, onConfirm: () => void}>({isOpen: false, message: '', onConfirm: () => {}});
  const [alertModal, setAlertModal] = useState<{isOpen: boolean, message: string}>({isOpen: false, message: ''});
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [allUsers, setAllUsers] = useState<any[]>([]);

  // Auth State
  const [user, setUser] = useState<any>(null);
  const [userRole, setUserRole] = useState<'client' | 'admin'>('client');
  const [isAuthReady, setIsAuthReady] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
          const isDefaultAdmin = currentUser.email === 'marcossilva192024@gmail.com';
          
          if (!userDoc.exists()) {
            const initialRole = isDefaultAdmin ? 'admin' : 'client';
            await setDoc(doc(db, 'users', currentUser.uid), {
              uid: currentUser.uid,
              email: currentUser.email,
              name: currentUser.displayName || 'Usuário',
              role: initialRole,
              photoUrl: currentUser.photoURL || ''
            });
            setUserRole(initialRole);
          } else {
            const dataRole = userDoc.data().role;
            // If it's the default admin but somehow they have 'client' role, upgrade them to 'admin'
            if (isDefaultAdmin && dataRole !== 'admin') {
              await updateDoc(doc(db, 'users', currentUser.uid), { role: 'admin' });
              setUserRole('admin');
            } else {
              setUserRole(dataRole);
            }
          }
        } catch (error) {
          console.error("Error fetching user role:", error);
          setUserRole(currentUser.email === 'marcossilva192024@gmail.com' ? 'admin' : 'client');
        }
      } else {
        setUserRole('client');
      }
      setIsAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const [isProductsLoaded, setIsProductsLoaded] = useState(false);
  const [isOffersLoaded, setIsOffersLoaded] = useState(false);
  const [isBannersLoaded, setIsBannersLoaded] = useState(false);

  useEffect(() => {
    if (!isAuthReady) return;

    const unsubProducts = onSnapshot(collection(db, 'products'), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any;
      setAppProducts(data);
      setIsProductsLoaded(true);
    }, (error) => {
      setIsProductsLoaded(true);
      try { handleFirestoreError(error, OperationType.GET, 'products'); } catch (e) { console.error(e); }
    });

    const unsubOffers = onSnapshot(collection(db, 'offers'), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any;
      setAppOfferProducts(data);
      setIsOffersLoaded(true);
    }, (error) => {
      setIsOffersLoaded(true);
      try { handleFirestoreError(error, OperationType.GET, 'offers'); } catch (e) { console.error(e); }
    });

    const unsubBanners = onSnapshot(collection(db, 'banners'), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any;
      setAppBanners(data);
      setIsBannersLoaded(true);
    }, (error) => {
      setIsBannersLoaded(true);
      try { handleFirestoreError(error, OperationType.GET, 'banners'); } catch (e) { console.error(e); }
    });

    let unsubOrders = () => {};
    let unsubNotifications = () => {};
    if (user) {
      const ordersRef = collection(db, 'orders');
      const q = userRole === 'admin' ? ordersRef : query(ordersRef, where('userId', '==', user.uid));
      
      unsubOrders = onSnapshot(q, (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any;
        setAdminOrders(data);
      }, (error: any) => {
        // Only log error if it's not a permission error during role transition
        if (error?.message && !error.message.includes('Missing or insufficient permissions')) {
          handleFirestoreError(error, OperationType.GET, 'orders');
        }
      });

      const notifRef = collection(db, 'notifications');
      const qNotif = userRole === 'admin' 
        ? query(notifRef, where('userId', 'in', ['admin', user.uid]))
        : query(notifRef, where('userId', '==', user.uid));
      
      unsubNotifications = onSnapshot(qNotif, (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any;
        // Sort by createdAt descending
        data.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        setNotifications(data);
      }, (error: any) => {
        if (error?.message && !error.message.includes('Missing or insufficient permissions')) {
          handleFirestoreError(error, OperationType.GET, 'notifications');
        }
      });
    }

    let unsubUsers = () => {};
    if (userRole === 'admin') {
      unsubUsers = onSnapshot(collection(db, 'users'), (snapshot) => {
        const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as any;
        setAllUsers(data);
      }, (error: any) => {
        if (error?.message && !error.message.includes('Missing or insufficient permissions')) {
          handleFirestoreError(error, OperationType.GET, 'users');
        }
      });
    }

    return () => {
      unsubProducts();
      unsubOffers();
      unsubBanners();
      unsubOrders();
      unsubNotifications();
      unsubUsers();
    };
  }, [isAuthReady, user, userRole]);

  // Mouse drag for banner carousel
  const carouselRef = React.useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [startX, setStartX] = useState(0);
  const [scrollLeftState, setScrollLeftState] = useState(0);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!carouselRef.current) return;
    setIsDragging(true);
    setStartX(e.pageX - carouselRef.current.offsetLeft);
    setScrollLeftState(carouselRef.current.scrollLeft);
  };

  const handleMouseLeave = () => {
    setIsDragging(false);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging || !carouselRef.current) return;
    e.preventDefault();
    const x = e.pageX - carouselRef.current.offsetLeft;
    const walk = (x - startX) * 2;
    carouselRef.current.scrollLeft = scrollLeftState - walk;
  };

  const handleBannerScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const scrollLeft = e.currentTarget.scrollLeft;
    const width = e.currentTarget.offsetWidth;
    const index = Math.round(scrollLeft / width);
    setActiveBanner(index);
  };

  const handleBulkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      let products: any[] = [];
      
      if (file.name.endsWith('.json')) {
        products = JSON.parse(text);
      } else if (file.name.endsWith('.csv')) {
        const lines = text.split('\n');
        const headers = lines[0].split(',').map(h => h.trim());
        for (let i = 1; i < lines.length; i++) {
          if (!lines[i].trim()) continue;
          const values = lines[i].split(',').map(v => v.trim());
          const product: any = {};
          headers.forEach((header, index) => {
            product[header] = values[index];
          });
          if (product.price) product.price = parseFloat(product.price);
          products.push(product);
        }
      }

      if (products.length > 0) {
        for (const product of products) {
          await addDoc(collection(db, 'products'), {
            name: product.name || 'Produto Sem Nome',
            price: product.price || 0,
            category: product.category || 'Outros',
            image: product.image || 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=800&q=80',
            unit: product.unit || '1 Unid.',
            description: product.description || ''
          });
        }
        setAlertModal({
          isOpen: true,
          message: `${products.length} produtos importados com sucesso!`,
        });
      }
    } catch (error) {
      console.error('Erro no upload em massa:', error);
      setAlertModal({
        isOpen: true,
        message: 'Erro ao importar produtos. Verifique o formato do arquivo.',
      });
    }
    
    e.target.value = '';
  };

  const allProducts = Array.from(new Map([...appProducts, ...appOfferProducts].map(item => [item.id, item])).values());
  
  const filteredProducts = allProducts.filter(product => {
    let matchesSearch = true;
    let matchesFilter = true;

    if (searchQuery) {
      matchesSearch = product.name.toLowerCase().includes(searchQuery.toLowerCase());
    }

    if (searchFilter.type === 'category') {
      matchesFilter = product.category === searchFilter.value;
    } else if (searchFilter.type === 'brand') {
      matchesFilter = product.name.toLowerCase().includes(searchFilter.value!.toLowerCase());
    }

    return matchesSearch && matchesFilter;
  });

  const addToCart = (product: Product, quantity: number = 1) => {
    setCart(prev => {
      const existing = prev.find(item => item.product.id === product.id);
      if (existing) {
        return prev.map(item =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [...prev, { product, quantity }];
    });
  };

  const updateQuantity = (productId: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === productId) {
        const newQuantity = Math.max(0, item.quantity + delta);
        return { ...item, quantity: newQuantity };
      }
      return item;
    }).filter(item => item.quantity > 0));
  };

  const removeFromCart = (productId: string) => {
    setCart(prev => prev.filter(item => item.product.id !== productId));
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartSubtotal = cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
  const deliveryFee = 15.00;
  const cartTotal = cartSubtotal + deliveryFee;

  const formatPrice = (price: number) => {
    return `R$ ${price.toFixed(2).replace('.', ',')}`;
  };

  const isAppLoaded = isAuthReady && isProductsLoaded && isOffersLoaded && isBannersLoaded;

  if (!isAppLoaded) {
    return (
      <div className={`min-h-screen font-sans flex justify-center items-center transition-colors duration-300 ${isDarkMode ? 'dark bg-gray-950 text-gray-100' : 'bg-[#f8f9fa] text-gray-900'}`}>
        <div className="flex flex-col items-center gap-4">
          <ShoppingCart className="text-green-600 w-16 h-16 animate-bounce" />
          <div className="text-center">
            <div className="text-green-600 font-bold text-lg">Supermercado</div>
            <div className="text-orange-500 font-black text-3xl">Vem Tem</div>
          </div>
          <div className="w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full animate-spin mt-4"></div>
        </div>
      </div>
    );
  }

  return (
    <div 
      className={`min-h-screen font-sans flex justify-center transition-colors duration-300 ${isDarkMode ? 'dark bg-gray-950 text-gray-100' : 'bg-[#f8f9fa] text-gray-900'}`}
    >
      {/* Mobile Container */}
      <div className="w-full max-w-md bg-white dark:bg-gray-900 min-h-screen relative pb-20 shadow-2xl overflow-x-hidden flex flex-col transition-colors duration-300">
        
        {/* Header */}
        {activeTab === 'home' && (
          <header className={`sticky top-0 z-50 bg-white dark:bg-gray-900 flex justify-between items-center p-4 pt-6 shrink-0 shadow-sm transition-colors duration-300`}>
            <div className="flex items-center gap-2">
              <ShoppingCart className="text-green-600 w-8 h-8" />
              <div className="leading-tight">
                <div className="text-green-600 font-bold text-[13px]">Supermercado</div>
                <div className="text-orange-500 font-bold text-lg">Vem Tem</div>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => setIsDarkMode(!isDarkMode)} className="p-2 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                {isDarkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
              <button onClick={() => setIsSettingsOpen(true)} className="relative p-2 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                <Bell className="w-5 h-5" />
                {notifications.some(n => !n.read) && (
                  <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white dark:border-gray-900"></span>
                )}
              </button>
              <button onClick={() => setIsSettingsOpen(true)} className="p-2 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 transition-colors">
                <Settings className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2">
                <img referrerPolicy="no-referrer" src={user?.photoURL || "https://i.pravatar.cc/150?img=47"} alt={user?.displayName || "Usuário"} className="w-10 h-10 rounded-full border-2 border-green-500 object-cover" />
                <div className="text-sm font-medium leading-tight hidden sm:block">
                  <span className="text-green-600 dark:text-green-500 text-[11px] font-bold">{formatTimeText()}</span><br/>
                  <span className="text-gray-900 dark:text-gray-100">{user ? user.displayName?.split(' ')[0] : 'Visitante'}!</span>
                </div>
              </div>
            </div>
          </header>
        )}

        {/* Settings / Notifications Modal */}
        {isSettingsOpen && (
          <div className="fixed inset-0 z-[100] bg-white dark:bg-gray-900 flex flex-col transition-colors duration-300">
            <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-800">
              <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Configurações & Notificações</h2>
              <button onClick={() => setIsSettingsOpen(false)} className="p-2 bg-gray-100 dark:bg-gray-800 rounded-full text-gray-800 dark:text-gray-200">
                <X className="w-6 h-6" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {/* Notificações */}
              <div>
                <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-3 flex items-center gap-2">
                  <Bell className="w-5 h-5" /> Notificações
                </h3>
                {notifications.length === 0 ? (
                  <p className="text-sm text-gray-500 dark:text-gray-400">Nenhuma notificação no momento.</p>
                ) : (
                  <div className="space-y-3">
                    {notifications.map(notif => (
                      <div key={notif.id} className={`p-3 rounded-xl border ${notif.read ? 'bg-gray-50 dark:bg-gray-800/50 border-gray-100 dark:border-gray-800' : 'bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800/50'}`}>
                        <div className="flex justify-between items-start mb-1">
                          <h4 className="font-bold text-sm text-gray-900 dark:text-gray-100">{notif.title}</h4>
                          <span className="text-[10px] text-gray-500 dark:text-gray-400">{new Date(notif.createdAt).toLocaleDateString()}</span>
                        </div>
                        <p className="text-xs text-gray-600 dark:text-gray-300">{notif.message}</p>
                        {!notif.read && (
                          <button 
                            onClick={async () => {
                              try {
                                await updateDoc(doc(db, 'notifications', notif.id), { read: true });
                              } catch (error) {
                                handleFirestoreError(error, OperationType.UPDATE, 'notifications');
                              }
                            }}
                            className="mt-2 text-[10px] font-bold text-green-600 dark:text-green-500 hover:underline"
                          >
                            Marcar como lida
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Gerenciamento de Administradores */}
              {userRole === 'admin' && (
                <div>
                  <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-3 flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5" /> Gerenciar Administradores
                  </h3>
                  <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
                    {allUsers.map(u => (
                      <div key={u.id} className="flex items-center justify-between p-3 border-b border-gray-100 dark:border-gray-700 last:border-0">
                        <div className="flex items-center gap-3">
                          <img referrerPolicy="no-referrer" src={u.photoUrl || "https://i.pravatar.cc/150?img=47"} alt={u.name} className="w-8 h-8 rounded-full object-cover" />
                          <div>
                            <div className="text-sm font-bold text-gray-900 dark:text-gray-100">{u.name}</div>
                            <div className="text-[10px] text-gray-500 dark:text-gray-400">{u.email}</div>
                          </div>
                        </div>
                        {u.email !== 'marcossilva192024@gmail.com' && (
                          <button
                            onClick={async () => {
                              try {
                                const newRole = u.role === 'admin' ? 'client' : 'admin';
                                await updateDoc(doc(db, 'users', u.id), { role: newRole });
                                
                                // Send notification to the user
                                await addDoc(collection(db, 'notifications'), {
                                  userId: u.id,
                                  title: newRole === 'admin' ? 'Você agora é um Administrador!' : 'Sua função de administrador foi revogada.',
                                  message: newRole === 'admin' ? 'Você tem acesso total ao painel de administração.' : 'Você voltou a ser um cliente comum.',
                                  type: 'system',
                                  read: false,
                                  createdAt: new Date().toISOString()
                                });
                              } catch (error) {
                                handleFirestoreError(error, OperationType.UPDATE, 'users');
                              }
                            }}
                            className={`px-3 py-1 rounded-full text-xs font-bold transition-colors ${u.role === 'admin' ? 'bg-red-100 text-red-700 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-400' : 'bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-400'}`}
                          >
                            {u.role === 'admin' ? 'Remover Admin' : 'Tornar Admin'}
                          </button>
                        )}
                        {u.email === 'marcossilva192024@gmail.com' && (
                          <span className="text-xs font-bold text-gray-400 dark:text-gray-500">Admin Principal</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Product Details Modal */}
        {selectedProduct && (
          <div className="absolute inset-0 z-[60] bg-white dark:bg-gray-900 flex flex-col transition-colors duration-300">
            {/* Header */}
            <div className={`flex justify-between items-center px-4 pt-6 pb-2 bg-white dark:bg-gray-900 z-10`}>
              <button 
                onClick={() => setSelectedProduct(null)}
                className="p-2 text-gray-800 dark:text-gray-200"
              >
                <ArrowLeft className="w-6 h-6" />
              </button>
              <h1 className="text-lg font-bold text-gray-900 dark:text-gray-100">Detalhes</h1>
              <div className="flex gap-2">
                {userRole === 'admin' && (
                  <button 
                    onClick={() => {
                      const isOffer = appOfferProducts.some(o => o.id === selectedProduct.id);
                      setAdminModal({ isOpen: true, type: isOffer ? 'offer' : 'product', action: 'edit', data: selectedProduct });
                    }}
                    className="p-2 text-blue-600 dark:text-blue-400"
                  >
                    <Pencil className="w-6 h-6" />
                  </button>
                )}
                <button className="p-2 text-gray-800 dark:text-gray-200">
                  <Share className="w-6 h-6" />
                </button>
                <button className="p-2 text-gray-800 dark:text-gray-200">
                  <Heart className="w-6 h-6" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto pb-24 bg-gray-50 dark:bg-gray-950">
              {/* Image Section */}
              <div className="relative h-64 bg-white flex items-center justify-center p-6">
                <img referrerPolicy="no-referrer" src={selectedProduct.image} alt={selectedProduct.name} className="max-h-full max-w-full object-contain drop-shadow-md" />
              </div>
              
              {/* Details Card */}
              <div className="bg-white dark:bg-gray-900 rounded-t-3xl -mt-6 relative z-10 p-5 pt-6 shadow-sm">
                <div className="flex justify-between items-start mb-2">
                  <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 leading-tight pr-4 flex-1">{selectedProduct.name}</h2>
                  <div className="flex flex-col items-end">
                    <span className="text-xl font-black text-green-600 dark:text-green-500">{formatPrice(selectedProduct.price)}</span>
                    <span className="text-xs text-gray-500 dark:text-gray-400">Em estoque</span>
                  </div>
                </div>
                
                <p className="text-gray-500 dark:text-gray-400 text-sm leading-relaxed mb-6">
                  {selectedProduct.description || "Produto de alta qualidade, selecionado especialmente para você. Ideal para o dia a dia da sua família, garantindo sabor e economia."}
                </p>

                <div className="border-t border-b border-gray-100 dark:border-gray-800 py-4 mb-6 flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-gray-100 dark:bg-gray-800 flex items-center justify-center">
                    <Store className="w-6 h-6 text-green-600 dark:text-green-500" />
                  </div>
                  <span className="font-medium text-gray-800 dark:text-gray-200">Meu Supermercado</span>
                </div>

                <div className="space-y-3 mb-8">
                  <div className="flex text-sm">
                    <span className="text-gray-500 dark:text-gray-400 w-24">Categoria</span>
                    <span className="text-gray-900 dark:text-gray-100 font-medium">- {selectedProduct.category}</span>
                  </div>
                  <div className="flex text-sm">
                    <span className="text-gray-500 dark:text-gray-400 w-24">Quantidade</span>
                    <span className="text-gray-900 dark:text-gray-100 font-medium">- 1 Unid.</span>
                  </div>
                  <div className="flex text-sm">
                    <span className="text-gray-500 dark:text-gray-400 w-24">Peso/Volume</span>
                    <span className="text-gray-900 dark:text-gray-100 font-medium">- {selectedProduct.unit}</span>
                  </div>
                </div>

                {/* Related Products */}
                {appProducts.filter(p => p.category === selectedProduct.category && p.id !== selectedProduct.id).length > 0 && (
                  <div>
                    <div className="flex justify-between items-end mb-4">
                      <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">Pessoas também pediram</h3>
                      <button className="text-sm text-gray-500 dark:text-gray-400">Ver tudo</button>
                    </div>
                    <div className="grid grid-cols-2 gap-3 pb-4">
                      {appProducts.filter(p => p.category === selectedProduct.category && p.id !== selectedProduct.id).slice(0, 4).map(related => (
                        <div key={related.id} onClick={() => setSelectedProduct(related)} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm p-3 flex flex-col relative cursor-pointer hover:shadow-md transition-shadow">
                          <div className="h-24 flex items-center justify-center mb-2">
                            <img referrerPolicy="no-referrer" src={related.image} alt={related.name} className="max-h-full max-w-full object-contain rounded-md" />
                          </div>
                          <div className="mt-auto">
                            <div className="text-lg font-black text-gray-900 dark:text-gray-100 mb-1">{formatPrice(related.price)}</div>
                            <div className="text-xs text-gray-600 dark:text-gray-300 line-clamp-1 mb-1">{related.name}</div>
                            <div className="text-[10px] text-gray-400">{related.unit}</div>
                          </div>
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              addToCart(related);
                            }}
                            className="absolute bottom-3 right-3 w-8 h-8 bg-green-600 rounded-full flex items-center justify-center text-white shadow-sm"
                          >
                            <Plus className="w-5 h-5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
            
            <div className="absolute bottom-0 left-0 right-0 p-4 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 flex items-center gap-4">
              <div className="flex items-center gap-3 bg-gray-100 dark:bg-gray-800 rounded-full px-2 py-1.5 border border-gray-200 dark:border-gray-700">
                <button 
                  onClick={() => setSelectedProductQuantity(Math.max(1, selectedProductQuantity - 1))}
                  className="w-8 h-8 flex items-center justify-center text-red-500"
                >
                  {selectedProductQuantity === 1 ? <Trash2 className="w-4 h-4" /> : <Minus className="w-4 h-4" />}
                </button>
                <span className="w-6 text-center font-medium text-gray-900 dark:text-gray-100">{selectedProductQuantity}</span>
                <button 
                  onClick={() => setSelectedProductQuantity(selectedProductQuantity + 1)}
                  className="w-8 h-8 flex items-center justify-center text-gray-900 dark:text-gray-100"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <button 
                onClick={() => {
                  addToCart(selectedProduct, selectedProductQuantity);
                  setSelectedProduct(null);
                }}
                className="flex-1 bg-[#2e7d32] hover:bg-green-800 text-white font-bold py-3.5 rounded-full text-base flex justify-center items-center gap-2 transition-colors"
              >
                Adicionar à Cesta - {formatPrice(selectedProduct.price * selectedProductQuantity)}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'home' && (
          <div className="flex-1 overflow-y-auto">
            {/* Search Input */}
            <div className="px-4 pb-4">
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input 
                  type="text" 
                  placeholder="Buscar produtos, marcas, ofertas..." 
                  className="w-full bg-gray-100 dark:bg-gray-800 dark:text-white rounded-full py-3 pl-12 pr-4 focus:outline-none focus:ring-2 focus:ring-green-500 text-sm font-medium placeholder-gray-400 dark:placeholder-gray-500" 
                />
              </div>
            </div>

            {/* Banner Carousel */}
            <div className="pb-6">
              <div 
                ref={carouselRef}
                className={`flex overflow-x-auto snap-x snap-mandatory hide-scrollbar ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
                onScroll={handleBannerScroll}
                onMouseDown={handleMouseDown}
                onMouseLeave={handleMouseLeave}
                onMouseUp={handleMouseUp}
                onMouseMove={handleMouseMove}
              >
                {appBanners.map((banner) => (
                  <div key={banner.id} className="min-w-full px-4 snap-center flex-shrink-0">
                    <div className="bg-white dark:bg-gray-800 rounded-2xl relative overflow-hidden flex h-36 shadow-sm border border-gray-100 dark:border-gray-700">
                      {!banner.titleLine1 ? (
                        <img 
                          src={banner.image} 
                          className="w-full h-full object-cover" 
                          alt="Banner" 
                        />
                      ) : (
                        <>
                          {/* Left side */}
                          <div className="w-[55%] p-4 flex flex-col justify-center z-10 relative">
                            <h2 className={`${banner.titleColor} font-black text-xl leading-tight mb-2 tracking-tight`}>
                              {banner.titleLine1}<br/>{banner.titleLine2}
                            </h2>
                            <div className={`${banner.bgColor} text-white text-xs font-bold px-3 py-1 rounded-md inline-block self-start`}>
                              {banner.subtitle}
                            </div>
                          </div>
                          
                          {/* Right side */}
                          <div className={`absolute right-0 top-0 bottom-0 w-[55%] ${banner.bgColor} z-0`} style={{ clipPath: 'polygon(20% 0, 100% 0, 100% 100%, 0% 100%)' }}></div>
                          <img 
                            src={banner.image} 
                            className="absolute right-0 top-0 h-full w-[50%] object-cover z-10 mix-blend-overlay opacity-90" 
                            alt="Banner" 
                          />
                        </>
                      )}
                    </div>
                  </div>
                ))}
              </div>
              
              {/* Pagination dots */}
              <div className="flex justify-center gap-1.5 mt-4">
                {appBanners.map((_, index) => (
                  <div 
                    key={index} 
                    className={`h-1.5 rounded-full transition-all duration-300 ${activeBanner === index ? 'w-6 bg-green-600' : 'w-1.5 bg-gray-300 dark:bg-gray-600'}`}
                  ></div>
                ))}
              </div>
            </div>

            {/* Categories */}
            <div className="px-4 pb-6">
              <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-4 tracking-wide">CATEGORIAS</h3>
              <div className="flex gap-4 overflow-x-auto hide-scrollbar pb-2 -mx-4 px-4">
                {categories.map(cat => (
                  <div key={cat.id} className="flex flex-col items-center gap-2 min-w-[72px]">
                    <div className={`w-16 h-16 rounded-full ${cat.bgColor} flex items-center justify-center text-3xl shadow-sm`}>
                      {cat.icon}
                    </div>
                    <span className="text-[11px] font-medium text-gray-800 dark:text-gray-200 text-center">{cat.name}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Ofertas Imperdíveis */}
            <div className="px-4 pb-6">
              <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-4 tracking-wide">OFERTAS IMPERDÍVEIS</h3>
              <div className="grid grid-cols-2 gap-3 pb-2">
                {appProducts.filter(p => p.rank).map(product => (
                  <div key={product.id} onClick={() => setSelectedProduct(product)} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm p-3 flex flex-col relative cursor-pointer hover:shadow-md transition-shadow">
                    {product.rank && (
                      <div className="absolute top-0 left-0 bg-orange-500 text-white text-[10px] font-bold w-6 h-6 flex items-center justify-center rounded-tl-2xl rounded-br-lg z-10">
                        {product.rank}
                      </div>
                    )}
                    <div className="h-24 w-full mb-3 flex items-center justify-center mt-2 rounded-xl p-1">
                      <img referrerPolicy="no-referrer" src={product.image} alt={product.name} className="max-h-full max-w-full object-contain" />
                    </div>
                    <h4 className="text-[13px] font-medium text-gray-900 dark:text-gray-100 leading-tight mb-2 h-10 line-clamp-2">{product.name}</h4>
                    <div className="mt-auto">
                      <div className="text-[11px] text-gray-400 line-through h-4">{product.oldPrice ? formatPrice(product.oldPrice) : ''}</div>
                      <div className="flex items-center justify-between mt-0.5">
                        <span className="font-bold text-gray-900 dark:text-gray-100 text-sm">{formatPrice(product.price)}</span>
                        <button 
                          onClick={(e) => { e.stopPropagation(); addToCart(product); }}
                          className="bg-green-600 text-white p-1.5 rounded-lg hover:bg-green-700 transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Outras Seções */}
            <div className="px-4 pb-6 flex gap-4 items-center">
              <button className="py-2 px-4 border-2 border-green-600 text-green-600 dark:text-green-500 dark:border-green-500 rounded-full font-bold text-sm hover:bg-green-50 dark:hover:bg-green-900/30 transition-colors whitespace-nowrap">
                SUA LISTA DE COMPRAS
              </button>
              <h3 className="font-bold text-gray-900 dark:text-gray-100 tracking-wide text-sm whitespace-nowrap">FAVORITOS DO DIA</h3>
            </div>

            {/* Favoritos do Dia List */}
            <div className="px-4 pb-6">
              <div className="grid grid-cols-2 gap-3 pb-2">
                {appProducts.filter(p => !p.rank).map(product => (
                  <div key={product.id} onClick={() => setSelectedProduct(product)} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm p-3 flex flex-col cursor-pointer hover:shadow-md transition-shadow">
                    <div className="h-20 w-full mb-2 flex items-center justify-center rounded-xl p-1">
                      <img referrerPolicy="no-referrer" src={product.image} alt={product.name} className="max-h-full max-w-full object-contain" />
                    </div>
                    <h4 className="text-[12px] font-medium text-gray-900 dark:text-gray-100 leading-tight mb-1 line-clamp-1">{product.name}</h4>
                    <div className="mt-auto flex items-center justify-between">
                      <span className="font-bold text-gray-900 dark:text-gray-100 text-xs">{formatPrice(product.price)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'search' && (
          <div className="flex-1 overflow-y-auto flex flex-col">
            {/* Search Input */}
            <div className={`px-4 pb-4 pt-6 sticky top-0 bg-[#f8f9fa] dark:bg-gray-950 z-10`}>
              <div className="relative flex items-center">
                <Search className="absolute left-4 text-gray-400 w-5 h-5" />
                <input 
                  type="text" 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar produtos, marcas, ofertas..." 
                  className="w-full bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 dark:text-white rounded-full py-3 pl-12 pr-10 focus:outline-none focus:ring-2 focus:ring-green-500 text-sm font-medium placeholder-gray-400 dark:placeholder-gray-500 shadow-sm" 
                />
                {searchQuery && (
                  <button onClick={() => setSearchQuery('')} className="absolute right-4 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                    <X className="w-5 h-5" />
                  </button>
                )}
              </div>
              
              {/* Active Filter Pill */}
              {searchFilter.type && (
                <div className="flex items-center gap-2 mt-3">
                  <span className="text-xs font-medium text-gray-500 dark:text-gray-400">Filtrando por:</span>
                  <div className="bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 px-3 py-1 rounded-full text-xs font-bold flex items-center gap-1">
                    {searchFilter.value}
                    <button onClick={() => setSearchFilter({type: null, value: null})} className="hover:text-green-900 dark:hover:text-green-200 ml-1">
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {(!searchQuery && !searchFilter.type) ? (
              <>
                {/* Buscas Recentes */}
                <div className="px-4 pb-6">
                  <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-3 tracking-wide text-[13px]">BUSCAS RECENTES</h3>
                  <div className="flex flex-wrap gap-2">
                    {['Leite desnatado', 'Cerveja Heineken', 'Peito de frango', 'Laranja', 'Sabonete'].map(term => (
                      <button 
                        key={term} 
                        onClick={() => setSearchQuery(term)}
                        className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 px-4 py-1.5 rounded-full text-[13px] font-medium hover:border-green-500 hover:text-green-600 dark:hover:text-green-400 transition-colors shadow-sm"
                      >
                        {term}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Navegar por Categoria */}
                <div className="px-4 pb-6">
                  <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-3 tracking-wide text-[13px]">NAVEGAR POR CATEGORIA</h3>
                  <div className="grid grid-cols-2 gap-3">
                    {categories.map(cat => (
                      <button 
                        key={cat.id} 
                        onClick={() => setSearchFilter({type: 'category', value: cat.name})}
                        className="bg-white dark:bg-gray-800 border border-gray-100 dark:border-gray-700 shadow-sm rounded-xl p-2.5 flex items-center justify-between hover:border-green-500 transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-full ${cat.bgColor} flex items-center justify-center text-xl shadow-sm`}>
                            {cat.icon}
                          </div>
                          <span className="text-[13px] font-medium text-gray-800 dark:text-gray-200">{cat.name}</span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-gray-400" />
                      </button>
                    ))}
                  </div>
                </div>

                {/* Marcas Populares */}
                <div className="px-4 pb-6">
                  <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-3 tracking-wide text-[13px]">MARCAS POPULARES</h3>
                  <div className="flex gap-4 overflow-x-auto hide-scrollbar pb-2 -mx-4 px-4">
                    {brands.map(brand => (
                      <div 
                        key={brand.id} 
                        onClick={() => setSearchFilter({type: 'brand', value: brand.name})}
                        className="flex flex-col items-center gap-2 min-w-[64px] cursor-pointer group"
                      >
                        <div className={`w-16 h-16 rounded-full border border-gray-200 dark:border-gray-700 flex items-center justify-center overflow-hidden shadow-sm group-hover:border-green-500 transition-colors ${brand.bgColor}`}>
                          <span className={`${brand.font} ${brand.textColor} text-xs text-center px-1 leading-tight`}>
                            {brand.shortName}
                          </span>
                        </div>
                        <span className="text-[11px] font-medium text-gray-800 dark:text-gray-200 text-center group-hover:text-green-600 transition-colors">{brand.name}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <div className="px-4 pb-24">
                <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-4 tracking-wide text-[13px]">
                  {filteredProducts.length} {filteredProducts.length === 1 ? 'RESULTADO' : 'RESULTADOS'}
                </h3>
                
                {filteredProducts.length > 0 ? (
                  <div className="grid grid-cols-2 gap-3">
                    {filteredProducts.map(product => (
                      <div key={product.id} onClick={() => setSelectedProduct(product)} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-100 dark:border-gray-700 shadow-sm p-3 flex flex-col relative cursor-pointer hover:shadow-md transition-shadow">
                        <div className="h-24 w-full mb-3 flex items-center justify-center mt-2 rounded-xl p-1">
                          <img referrerPolicy="no-referrer" src={product.image} alt={product.name} className="max-h-full max-w-full object-contain" />
                        </div>
                        <h4 className="text-[13px] font-medium text-gray-900 dark:text-gray-100 leading-tight mb-2 h-10 line-clamp-2">{product.name}</h4>
                        <div className="mt-auto">
                          <div className="text-[11px] text-gray-400 line-through h-4">{product.oldPrice ? formatPrice(product.oldPrice) : ''}</div>
                          <div className="flex items-center justify-between mt-0.5">
                            <span className="font-bold text-gray-900 dark:text-gray-100 text-sm">{formatPrice(product.price)}</span>
                            <button 
                              onClick={(e) => { e.stopPropagation(); addToCart(product); }}
                              className="bg-green-600 text-white p-1.5 rounded-lg hover:bg-green-700 transition-colors"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mb-4">
                      <Search className="w-8 h-8 text-gray-400" />
                    </div>
                    <h4 className="text-lg font-bold text-gray-900 dark:text-gray-100 mb-2">Nenhum produto encontrado</h4>
                    <p className="text-sm text-gray-500 dark:text-gray-400">Tente buscar por termos diferentes ou remova os filtros.</p>
                    <button 
                      onClick={() => { setSearchQuery(''); setSearchFilter({type: null, value: null}); }}
                      className="mt-6 text-green-600 font-bold text-sm hover:underline"
                    >
                      Limpar busca
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'cart' && (
          <div className={`flex-1 overflow-y-auto flex flex-col px-4 pt-6 pb-6`}>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-4 tracking-tight uppercase">SEU CARRINHO ({cartCount} ITENS)</h2>
            
            <div className="flex-1 space-y-3 mb-6">
              {cart.map(item => (
                <div key={item.product.id} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-3 flex gap-3 shadow-sm relative">
                  <div className="w-20 h-20 flex-shrink-0 flex items-center justify-center rounded-lg p-1 border border-gray-100 dark:border-gray-700">
                    <img referrerPolicy="no-referrer" src={item.product.image} alt={item.product.name} className="max-w-full max-h-full object-contain" />
                  </div>
                  <div className="flex-1 flex flex-col justify-between">
                    <div className="pr-6">
                      <h3 className="text-[14px] font-medium text-gray-900 dark:text-gray-100 leading-tight line-clamp-2">{item.product.name}</h3>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <span className="font-bold text-gray-900 dark:text-gray-100 text-base">{formatPrice(item.product.price)}</span>
                      <div className="flex items-center gap-3 border border-gray-300 dark:border-gray-600 rounded-lg px-2 py-1 bg-white dark:bg-gray-800">
                        <button onClick={() => updateQuantity(item.product.id, -1)} className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:text-gray-300">
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="text-sm font-bold w-4 text-center">{item.quantity}</span>
                        <button onClick={() => updateQuantity(item.product.id, 1)} className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:text-gray-300">
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                  <button 
                    onClick={() => removeFromCart(item.product.id)}
                    className="absolute top-3 right-3 text-red-400 hover:text-red-600 transition-colors"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              ))}
            </div>

            <div className="mt-auto">
              <div className="space-y-1 mb-4">
                <div className="flex justify-between text-[15px] font-medium text-gray-800 dark:text-gray-200">
                  <span>SUBTOTAL ({cartCount} itens):</span>
                  <span>{formatPrice(cartSubtotal)}</span>
                </div>
                <div className="flex justify-between text-[15px] font-medium text-gray-800 dark:text-gray-200">
                  <span>ENTREGA:</span>
                  <span>{formatPrice(deliveryFee)}</span>
                </div>
                <div className="flex justify-between text-lg font-bold text-gray-900 dark:text-gray-100 pt-1">
                  <span>TOTAL:</span>
                  <span>{formatPrice(cartTotal)}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 mb-4">
                <span className="text-[15px] font-medium text-gray-800 dark:text-gray-200 underline decoration-gray-400 underline-offset-4">Cupom de Desconto?</span>
                <input type="text" className="flex-1 border border-gray-300 dark:border-gray-600 bg-transparent dark:text-white rounded-full h-8 px-3 focus:outline-none focus:border-green-500" />
              </div>

              <button 
                onClick={() => setActiveTab('checkout')}
                className="w-full bg-[#2e7d32] hover:bg-green-800 text-white font-bold py-3.5 rounded-full text-base flex justify-center items-center gap-2 transition-colors"
              >
                FINALIZAR COMPRA
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {activeTab === 'offers' && (
          <div className={`flex-1 overflow-y-auto flex flex-col px-4 pt-6 pb-6`}>
            <h2 className="text-2xl font-black text-gray-900 dark:text-gray-100 mb-4 tracking-tight uppercase">OFERTAS DA SEMANA</h2>
            
            {/* Banner */}
            <div className="bg-gradient-to-r from-[#f97316] to-[#ea580c] rounded-2xl p-5 relative overflow-hidden shadow-sm mb-6">
              {/* Abstract shapes */}
              <div className="absolute top-0 left-0 w-32 h-32 bg-orange-300 rounded-full mix-blend-overlay opacity-40 -translate-x-1/2 -translate-y-1/2"></div>
              <div className="absolute bottom-0 right-0 w-40 h-40 bg-orange-500 rounded-full mix-blend-overlay opacity-40 translate-x-1/3 translate-y-1/3"></div>
              <div className="absolute top-4 right-8 w-6 h-6 bg-yellow-300 rotate-45 mix-blend-overlay opacity-80"></div>
              <div className="absolute bottom-4 left-1/4 w-4 h-4 bg-yellow-400 rounded-full mix-blend-overlay opacity-80"></div>
              
              <div className="relative z-10 text-center">
                <h3 className="text-white font-bold text-[17px] leading-tight mb-1">SUPER DESCONTOS:</h3>
                <p className="text-white font-medium text-[15px] leading-snug">
                  Até 50% de DESCONTO em<br/>Mercearia e Laticínios!<br/>Desfrute!
                </p>
              </div>
            </div>

            {/* Categorias de Oferta */}
            <div className="mb-6">
              <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-4 tracking-wide text-[15px] uppercase">CATEGORIAS DE OFERTA</h3>
              <div className="flex justify-between items-start">
                {offerCategories.map(cat => (
                  <div key={cat.id} className="flex flex-col items-center gap-2">
                    <div className={`w-14 h-14 rounded-full ${cat.bgColor} border ${cat.borderColor} flex items-center justify-center ${cat.color} shadow-sm`}>
                      {cat.icon}
                    </div>
                    <span className="text-[11px] font-medium text-gray-800 dark:text-gray-200 text-center leading-tight">{cat.name}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Product Grid */}
            <div className="grid grid-cols-2 gap-3 mb-4">
              {appOfferProducts.map(product => (
                <div key={product.id} onClick={() => setSelectedProduct({ id: product.id, name: product.name, price: product.price, oldPrice: product.oldPrice, category: product.category, unit: product.unit, image: product.image })} className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-2.5 flex flex-col shadow-sm cursor-pointer hover:shadow-md transition-shadow">
                  <div className="flex gap-2 mb-3 h-[88px]">
                    <div className="w-[45%] flex flex-col items-center justify-center relative rounded-xl p-1">
                      <img referrerPolicy="no-referrer" src={product.image} alt={product.name} className="max-h-16 object-contain" />
                      {product.tag && (
                        <div className={`absolute -bottom-1 w-[120%] text-center text-[7.5px] font-bold py-0.5 px-0.5 rounded-sm leading-tight z-10 shadow-sm ${product.tagColor}`}>
                          {product.tag}
                        </div>
                      )}
                    </div>
                    <div className="w-[55%] flex flex-col justify-center">
                      <h4 className="text-[10px] font-medium text-gray-900 dark:text-gray-100 leading-[1.1] line-clamp-3 mb-1">{product.name}</h4>
                      <div className="text-[11px] text-gray-500 dark:text-gray-400 line-through leading-none">{product.oldPrice ? formatPrice(product.oldPrice) : ''}</div>
                      <div className="text-[15px] font-black text-gray-900 dark:text-gray-100 leading-none mt-0.5">{formatPrice(product.price)}</div>
                    </div>
                  </div>
                  <button 
                    onClick={(e) => { e.stopPropagation(); addToCart({ id: product.id, name: product.name, price: product.price, category: product.category, unit: product.unit, image: product.image }); }}
                    className="w-full bg-[#2e7d32] text-white rounded-xl py-2 flex items-center justify-center gap-1.5 text-[11px] font-bold hover:bg-green-800 transition-colors mt-auto"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    ADICIONAR
                  </button>
                </div>
              ))}
            </div>

            <div className="flex justify-center mt-2">
              <button className="text-green-700 dark:text-green-500 font-medium text-sm hover:underline">
                Ver Mais
              </button>
            </div>
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="flex-1 overflow-y-auto bg-[#f8f9fa] dark:bg-gray-900 flex flex-col px-4 pb-6">
            {/* Profile Card */}
            <div className={`${user ? 'mt-12' : 'mt-6'} mb-6 relative`}>
              <div className={`bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 ${user ? 'pt-14' : 'pt-6'} pb-6 px-4 flex flex-col items-center text-center relative`}>
                {/* Profile Picture (overlapping) */}
                {user && (
                  <div className="absolute -top-12 left-1/2 -translate-x-1/2">
                    <div className="w-24 h-24 rounded-full border-4 border-white dark:border-gray-900 shadow-md overflow-hidden bg-white dark:bg-gray-900 relative">
                      <img referrerPolicy="no-referrer" src={user.photoURL || "https://i.pravatar.cc/150?img=47"} alt={user.displayName || "Usuário"} className="w-full h-full object-cover" />
                      {/* Green ring around the image */}
                      <div className="absolute inset-0 rounded-full border-4 border-green-600 pointer-events-none"></div>
                    </div>
                  </div>
                )}

                <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-2">{user?.displayName || "Visitante"}</h2>
                
                {user ? (
                  <>
                    <div className="bg-gray-100 dark:bg-gray-800 rounded-full py-1.5 px-3 flex items-center gap-1.5 mb-4">
                      <Award className="w-4 h-4 text-gray-500 dark:text-gray-400 fill-gray-300 dark:fill-gray-600" />
                      <span className="text-[10px] font-bold text-gray-700 dark:text-gray-300 uppercase tracking-wide">Membro Exclusivo Vem Tem - Nível Prata</span>
                    </div>

                    <div className="flex gap-2">
                      <button className="bg-[#2e7d32] hover:bg-green-800 text-white font-bold py-2 px-6 rounded-full text-sm transition-colors">
                        EDITAR PERFIL
                      </button>
                      <button onClick={() => signOut(auth)} className="bg-red-100 hover:bg-red-200 text-red-700 font-bold py-2 px-6 rounded-full text-sm transition-colors flex items-center gap-2">
                        <LogOut className="w-4 h-4" /> SAIR
                      </button>
                    </div>
                  </>
                ) : (
                  <button onClick={() => signInWithPopup(auth, googleProvider)} className="bg-[#2e7d32] hover:bg-green-800 text-white font-bold py-2 px-6 rounded-full text-sm transition-colors flex items-center gap-2">
                    <LogIn className="w-4 h-4" /> FAZER LOGIN
                  </button>
                )}
              </div>
            </div>

            {/* Grid of Options */}
            {user && (
              <div className="grid grid-cols-2 gap-3 mb-6">
                
                {/* Minhas Compras */}
                <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <ShoppingCart className="w-5 h-5 text-gray-800 dark:text-gray-200" />
                    <h3 className="font-bold text-gray-900 dark:text-gray-100 text-[11px] tracking-wide">MINHAS COMPRAS</h3>
                  </div>
                  <div className="space-y-3">
                    <button onClick={() => setActiveTab('orders')} className="w-full flex items-center justify-between group">
                      <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300 group-hover:text-green-600 transition-colors">
                        <Calendar className="w-4 h-4" />
                        <span className="text-xs font-medium">Pedidos Anteriores</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </button>
                    <button onClick={() => setActiveTab('lists')} className="w-full flex items-center justify-between group">
                      <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300 group-hover:text-green-600 transition-colors">
                        <ClipboardList className="w-4 h-4" />
                        <span className="text-xs font-medium">Listas de Compras</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </button>
                    <button className="w-full flex items-center justify-between group">
                      <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300 group-hover:text-green-600 transition-colors">
                        <List className="w-4 h-4" />
                        <span className="text-xs font-medium">Mercados</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </button>
                  </div>
                </div>

                {/* Dados e Endereços */}
                <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <MapPin className="w-5 h-5 text-gray-800 dark:text-gray-200" />
                    <h3 className="font-bold text-gray-900 dark:text-gray-100 text-[11px] tracking-wide leading-tight">DADOS E<br/>ENDEREÇOS</h3>
                  </div>
                  <div className="space-y-3">
                    <button onClick={() => setActiveTab('addresses')} className="w-full flex items-center justify-between group">
                      <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300 group-hover:text-green-600 transition-colors text-left">
                        <MapPin className="w-4 h-4 shrink-0" />
                        <span className="text-xs font-medium leading-tight">Endereços de<br/>Entrega</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
                    </button>
                  </div>
                </div>

                {/* Pagamentos */}
                <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <CreditCard className="w-5 h-5 text-gray-800 dark:text-gray-200" />
                    <h3 className="font-bold text-gray-900 dark:text-gray-100 text-[11px] tracking-wide">PAGAMENTOS</h3>
                  </div>
                  <div className="space-y-3">
                    <button onClick={() => setActiveTab('cards')} className="w-full flex items-center justify-between group">
                      <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300 group-hover:text-green-600 transition-colors">
                        <CreditCard className="w-4 h-4" />
                        <span className="text-xs font-medium">Cartões Salvos</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </button>
                    {/* Credit Card Image Mock */}
                    <div className="mt-2 pl-6">
                      <div className="w-16 h-10 bg-gradient-to-br from-blue-800 to-blue-900 rounded-md shadow-sm relative overflow-hidden">
                        <div className="absolute top-1 left-1 w-2 h-1.5 bg-yellow-400 rounded-sm opacity-80"></div>
                        <div className="absolute bottom-1 right-1 flex">
                          <div className="w-2.5 h-2.5 rounded-full bg-red-500 opacity-80"></div>
                          <div className="w-2.5 h-2.5 rounded-full bg-yellow-500 opacity-80 -ml-1"></div>
                        </div>
                        <div className="absolute bottom-1 left-1 text-[4px] text-white font-mono opacity-80">**** 1234</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Configurações */}
                <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Settings className="w-5 h-5 text-gray-800 dark:text-gray-200" />
                    <h3 className="font-bold text-gray-900 dark:text-gray-100 text-[11px] tracking-wide">CONFIGURAÇÕES</h3>
                  </div>
                  <div className="space-y-3">
                    <button onClick={() => setActiveTab('settings')} className="w-full flex items-center justify-between group">
                      <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300 group-hover:text-green-600 transition-colors">
                        <Bell className="w-4 h-4" />
                        <span className="text-xs font-medium">Notificações</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </button>
                    <button onClick={() => setActiveTab('settings')} className="w-full flex items-center justify-between group">
                      <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300 group-hover:text-green-600 transition-colors">
                        <ShieldCheck className="w-4 h-4" />
                        <span className="text-xs font-medium">Segurança</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </button>
                    <button onClick={() => setActiveTab('settings')} className="w-full flex items-center justify-between group">
                      <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300 group-hover:text-green-600 transition-colors">
                        <Globe className="w-4 h-4" />
                        <span className="text-xs font-medium">Idioma</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </button>
                  </div>
                </div>

                {/* Ajuda e Suporte */}
                <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <HelpCircle className="w-5 h-5 text-gray-800 dark:text-gray-200" />
                    <h3 className="font-bold text-gray-900 dark:text-gray-100 text-[11px] tracking-wide">AJUDA E SUPORTE</h3>
                  </div>
                  <div className="space-y-3">
                    <button onClick={() => setActiveTab('support')} className="w-full flex items-center justify-between group">
                      <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300 group-hover:text-green-600 transition-colors">
                        <MessageSquare className="w-4 h-4" />
                        <span className="text-xs font-medium">Fale Conosco</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </button>
                    <button onClick={() => setActiveTab('support')} className="w-full flex items-center justify-between group">
                      <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300 group-hover:text-green-600 transition-colors">
                        <Info className="w-4 h-4" />
                        <span className="text-xs font-medium">Quem Somos</span>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </button>
                  </div>
                </div>

                {/* Painel Admin */}
                {userRole === 'admin' && (
                  <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-sm border border-gray-100 dark:border-gray-700 p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <ShieldCheck className="w-5 h-5 text-gray-800 dark:text-gray-200" />
                      <h3 className="font-bold text-gray-900 dark:text-gray-100 text-[11px] tracking-wide">ADMINISTRAÇÃO</h3>
                    </div>
                    <div className="space-y-3">
                      <button onClick={() => { setActiveTab('admin'); setAdminTab('dashboard'); }} className="w-full flex items-center justify-between group">
                        <div className="flex items-center gap-2 text-gray-600 dark:text-gray-300 group-hover:text-green-600 transition-colors">
                          <Settings className="w-4 h-4" />
                          <span className="text-xs font-medium">Painel do Administrador</span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-gray-400" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'checkout' && (
          <div className="flex-1 overflow-y-auto flex flex-col bg-[#f8f9fa] dark:bg-gray-900">
            {orderSuccess ? (
              <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                <div className="w-24 h-24 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mb-6">
                  <CheckCircle className="w-12 h-12 text-green-600 dark:text-green-500" />
                </div>
                <h2 className="text-2xl font-bold text-gray-900 dark:text-gray-100 mb-2">Pedido Confirmado!</h2>
                <p className="text-gray-600 dark:text-gray-400 mb-8">Seu pedido foi recebido e está sendo preparado para entrega.</p>
                <button 
                  onClick={() => {
                    setCart([]);
                    setOrderSuccess(false);
                    setActiveTab('home');
                  }}
                  className="w-full bg-[#2e7d32] hover:bg-green-800 text-white font-bold py-3.5 rounded-full text-base transition-colors"
                >
                  VOLTAR PARA O INÍCIO
                </button>
              </div>
            ) : (
              <>
                <div className={`bg-white dark:bg-gray-800 px-4 pt-6 pb-4 flex items-center gap-3 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-10`}>
                  <button onClick={() => setActiveTab('cart')} className="text-gray-800 dark:text-gray-200">
                    <ArrowLeft className="w-6 h-6" />
                  </button>
                  <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Finalizar Compra</h2>
                </div>

                <div className="p-4 space-y-6 pb-24">
                  {/* Endereço */}
                  <section>
                    <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-3 text-sm uppercase">Endereço de Entrega</h3>
                    <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm flex items-start gap-3">
                      <MapPin className="w-6 h-6 text-green-600 shrink-0 mt-0.5" />
                      <div className="flex-1">
                        <h4 className="font-bold text-gray-900 dark:text-gray-100 text-sm">Casa</h4>
                        <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">Rua das Flores, 123 - Apto 45<br/>Jardim Primavera, São Paulo - SP</p>
                      </div>
                      <button className="text-green-600 text-sm font-bold">Trocar</button>
                    </div>
                  </section>

                  {/* Pagamento */}
                  <section>
                    <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-3 text-sm uppercase">Forma de Pagamento</h3>
                    <div className="space-y-3">
                      <label className={`flex items-center gap-3 p-4 rounded-2xl border cursor-pointer transition-colors ${paymentMethod === 'credit_card' ? 'border-green-500 bg-green-50 dark:bg-green-900/20' : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800'}`}>
                        <input type="radio" name="payment" checked={paymentMethod === 'credit_card'} onChange={() => setPaymentMethod('credit_card')} className="text-green-600 focus:ring-green-500 w-4 h-4" />
                        <CreditCard className={`w-6 h-6 ${paymentMethod === 'credit_card' ? 'text-green-600' : 'text-gray-500 dark:text-gray-400'}`} />
                        <div className="flex-1">
                          <span className="font-medium text-gray-900 dark:text-gray-100 text-sm block">Cartão de Crédito</span>
                          <span className="text-xs text-gray-500 dark:text-gray-400">Terminado em 1234</span>
                        </div>
                      </label>
                      <label className={`flex items-center gap-3 p-4 rounded-2xl border cursor-pointer transition-colors ${paymentMethod === 'pix' ? 'border-green-500 bg-green-50 dark:bg-green-900/20' : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800'}`}>
                        <input type="radio" name="payment" checked={paymentMethod === 'pix'} onChange={() => setPaymentMethod('pix')} className="text-green-600 focus:ring-green-500 w-4 h-4" />
                        <QrCode className={`w-6 h-6 ${paymentMethod === 'pix' ? 'text-green-600' : 'text-gray-500 dark:text-gray-400'}`} />
                        <span className="font-medium text-gray-900 dark:text-gray-100 text-sm flex-1">PIX</span>
                      </label>
                      <label className={`flex items-center gap-3 p-4 rounded-2xl border cursor-pointer transition-colors ${paymentMethod === 'money' ? 'border-green-500 bg-green-50 dark:bg-green-900/20' : 'border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800'}`}>
                        <input type="radio" name="payment" checked={paymentMethod === 'money'} onChange={() => setPaymentMethod('money')} className="text-green-600 focus:ring-green-500 w-4 h-4" />
                        <Wallet className={`w-6 h-6 ${paymentMethod === 'money' ? 'text-green-600' : 'text-gray-500 dark:text-gray-400'}`} />
                        <span className="font-medium text-gray-900 dark:text-gray-100 text-sm flex-1">Dinheiro na Entrega</span>
                      </label>
                    </div>
                  </section>

                  {/* Resumo */}
                  <section>
                    <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-3 text-sm uppercase">Resumo do Pedido</h3>
                    <div className="bg-white dark:bg-gray-800 p-4 rounded-2xl border border-gray-200 dark:border-gray-700 shadow-sm space-y-2">
                      <div className="flex justify-between text-sm text-gray-600 dark:text-gray-400">
                        <span>Produtos ({cartCount})</span>
                        <span>{formatPrice(cartSubtotal)}</span>
                      </div>
                      <div className="flex justify-between text-sm text-gray-600 dark:text-gray-400">
                        <span>Taxa de Entrega</span>
                        <span>{formatPrice(deliveryFee)}</span>
                      </div>
                      <div className="pt-2 mt-2 border-t border-gray-100 dark:border-gray-700 flex justify-between font-bold text-gray-900 dark:text-gray-100 text-lg">
                        <span>Total</span>
                        <span className="text-green-600 dark:text-green-500">{formatPrice(cartTotal)}</span>
                      </div>
                    </div>
                  </section>
                </div>

                <div className="absolute bottom-0 left-0 right-0 p-4 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 z-20">
                  <button 
                    onClick={async () => {
                      if (!user) {
                        alert("Por favor, faça login para finalizar o pedido.");
                        setActiveTab('profile');
                        return;
                      }
                      try {
                        const orderData: any = {
                          userId: user.uid,
                          customer: user.displayName || 'Cliente',
                          total: cartTotal,
                          status: 'pending',
                          date: new Date().toLocaleDateString('pt-BR'),
                          items: cartCount,
                          cartItems: JSON.stringify(cart)
                        };
                        await addDoc(collection(db, 'orders'), orderData);
                        
                        await addDoc(collection(db, 'notifications'), {
                          userId: 'admin',
                          title: 'Novo Pedido Recebido',
                          message: `O cliente ${user.displayName || 'Visitante'} realizou um pedido no valor de ${formatPrice(cartTotal)}.`,
                          type: 'order',
                          read: false,
                          createdAt: new Date().toISOString()
                        });

                        setOrderSuccess(true);
                      } catch (error) {
                        handleFirestoreError(error, OperationType.CREATE, 'orders');
                      }
                    }}
                    className="w-full bg-[#2e7d32] hover:bg-green-800 text-white font-bold py-3.5 rounded-full text-base flex justify-center items-center gap-2 transition-colors"
                  >
                    CONFIRMAR PEDIDO
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="flex-1 overflow-y-auto flex flex-col bg-[#f8f9fa] dark:bg-gray-900">
            <div className={`bg-white dark:bg-gray-800 px-4 pt-6 pb-4 flex items-center gap-3 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-10`}>
              <button onClick={() => setActiveTab('profile')} className="text-gray-800 dark:text-gray-200">
                <ArrowLeft className="w-6 h-6" />
              </button>
              <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Meus Pedidos</h2>
            </div>

            <div className="p-4 space-y-4">
              {/* Order 1 */}
              <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 shadow-sm">
                <div className="flex justify-between items-center mb-3">
                  <span className="font-bold text-gray-900 dark:text-gray-100">Pedido #8492</span>
                  <span className="text-xs font-bold text-green-600 bg-green-100 dark:bg-green-900/30 px-2 py-1 rounded-md">Entregue</span>
                </div>
                <div className="text-sm text-gray-500 dark:text-gray-400 mb-3">15 de Março de 2026 • 14:30</div>
                <div className="flex items-center gap-2 mb-4">
                  <div className="flex -space-x-2">
                    <img referrerPolicy="no-referrer" src="https://images.unsplash.com/photo-1586201375761-83865001e8ac?w=100&q=80" className="w-8 h-8 rounded-full border-2 border-white dark:border-gray-800 object-cover" />
                    <img referrerPolicy="no-referrer" src="https://images.unsplash.com/photo-1563636619-e9143da7973b?w=100&q=80" className="w-8 h-8 rounded-full border-2 border-white dark:border-gray-800 object-cover" />
                    <div className="w-8 h-8 rounded-full border-2 border-white dark:border-gray-800 bg-gray-100 dark:bg-gray-700 flex items-center justify-center text-[10px] font-bold text-gray-600 dark:text-gray-300">+3</div>
                  </div>
                  <span className="text-sm text-gray-600 dark:text-gray-300 ml-2">5 itens</span>
                </div>
                <div className="flex justify-between items-center pt-3 border-t border-gray-100 dark:border-gray-700">
                  <span className="font-bold text-gray-900 dark:text-gray-100">R$ 145,90</span>
                  <button className="text-green-600 font-bold text-sm hover:underline">Ver Detalhes</button>
                </div>
              </div>

              {/* Order 2 */}
              <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 shadow-sm">
                <div className="flex justify-between items-center mb-3">
                  <span className="font-bold text-gray-900 dark:text-gray-100">Pedido #8450</span>
                  <span className="text-xs font-bold text-orange-600 bg-orange-100 dark:bg-orange-900/30 px-2 py-1 rounded-md">Em Separação</span>
                </div>
                <div className="text-sm text-gray-500 dark:text-gray-400 mb-3">Hoje • 09:15</div>
                <div className="flex items-center gap-2 mb-4">
                  <div className="flex -space-x-2">
                    <img referrerPolicy="no-referrer" src="https://images.unsplash.com/photo-1610557892470-55d9e80c0bce?w=100&q=80" className="w-8 h-8 rounded-full border-2 border-white dark:border-gray-800 object-cover" />
                    <img referrerPolicy="no-referrer" src="https://images.unsplash.com/photo-1614316311776-43f620e79144?w=100&q=80" className="w-8 h-8 rounded-full border-2 border-white dark:border-gray-800 object-cover" />
                  </div>
                  <span className="text-sm text-gray-600 dark:text-gray-300 ml-2">2 itens</span>
                </div>
                <div className="flex justify-between items-center pt-3 border-t border-gray-100 dark:border-gray-700">
                  <span className="font-bold text-gray-900 dark:text-gray-100">R$ 62,80</span>
                  <button className="text-green-600 font-bold text-sm hover:underline">Ver Detalhes</button>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'lists' && (
          <div className="flex-1 overflow-y-auto flex flex-col bg-[#f8f9fa] dark:bg-gray-900">
            <div className={`bg-white dark:bg-gray-800 px-4 pt-6 pb-4 flex items-center gap-3 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-10`}>
              <button onClick={() => setActiveTab('profile')} className="text-gray-800 dark:text-gray-200">
                <ArrowLeft className="w-6 h-6" />
              </button>
              <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Listas de Compras</h2>
            </div>
            <div className="p-4 space-y-4">
              <button className="w-full bg-white dark:bg-gray-800 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-2xl p-4 flex flex-col items-center justify-center text-gray-500 dark:text-gray-400 hover:text-green-600 hover:border-green-600 dark:hover:text-green-500 dark:hover:border-green-500 transition-colors">
                <Plus className="w-8 h-8 mb-2" />
                <span className="font-medium">Criar Nova Lista</span>
              </button>
              
              <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 shadow-sm flex justify-between items-center cursor-pointer hover:shadow-md transition-shadow">
                <div>
                  <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-1">Churrasco de Domingo</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">12 itens • Atualizado há 2 dias</p>
                </div>
                <ChevronRight className="w-5 h-5 text-gray-400" />
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 shadow-sm flex justify-between items-center cursor-pointer hover:shadow-md transition-shadow">
                <div>
                  <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-1">Compras do Mês</h3>
                  <p className="text-sm text-gray-500 dark:text-gray-400">45 itens • Atualizado há 1 semana</p>
                </div>
                <ChevronRight className="w-5 h-5 text-gray-400" />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'addresses' && (
          <div className="flex-1 overflow-y-auto flex flex-col bg-[#f8f9fa] dark:bg-gray-900">
            <div className={`bg-white dark:bg-gray-800 px-4 pt-6 pb-4 flex items-center gap-3 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-10`}>
              <button onClick={() => setActiveTab('profile')} className="text-gray-800 dark:text-gray-200">
                <ArrowLeft className="w-6 h-6" />
              </button>
              <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Endereços de Entrega</h2>
            </div>
            <div className="p-4 space-y-4">
              <button className="w-full bg-white dark:bg-gray-800 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-2xl p-4 flex flex-col items-center justify-center text-gray-500 dark:text-gray-400 hover:text-green-600 hover:border-green-600 dark:hover:text-green-500 dark:hover:border-green-500 transition-colors">
                <Plus className="w-8 h-8 mb-2" />
                <span className="font-medium">Adicionar Novo Endereço</span>
              </button>
              
              <div className="bg-green-50 dark:bg-green-900/20 rounded-2xl border border-green-500 p-4 shadow-sm relative">
                <div className="absolute top-4 right-4 bg-green-600 text-white text-[10px] font-bold px-2 py-1 rounded-md">PRINCIPAL</div>
                <div className="flex items-start gap-3">
                  <MapPin className="w-6 h-6 text-green-600 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-1">Casa</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                      Rua das Flores, 123 - Apto 45<br/>
                      Jardim Primavera<br/>
                      São Paulo - SP, 01234-567
                    </p>
                    <div className="mt-3 flex gap-3">
                      <button className="text-sm font-bold text-green-600 hover:underline">Editar</button>
                      <button className="text-sm font-bold text-red-500 hover:underline">Excluir</button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <MapPin className="w-6 h-6 text-gray-400 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-1">Trabalho</h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
                      Av. Paulista, 1000 - Conjunto 101<br/>
                      Bela Vista<br/>
                      São Paulo - SP, 01310-100
                    </p>
                    <div className="mt-3 flex gap-3">
                      <button className="text-sm font-bold text-green-600 hover:underline">Tornar Principal</button>
                      <button className="text-sm font-bold text-gray-500 hover:underline">Editar</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'cards' && (
          <div className="flex-1 overflow-y-auto flex flex-col bg-[#f8f9fa] dark:bg-gray-900">
            <div className={`bg-white dark:bg-gray-800 px-4 pt-6 pb-4 flex items-center gap-3 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-10`}>
              <button onClick={() => setActiveTab('profile')} className="text-gray-800 dark:text-gray-200">
                <ArrowLeft className="w-6 h-6" />
              </button>
              <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Cartões Salvos</h2>
            </div>
            <div className="p-4 space-y-4">
              <button className="w-full bg-white dark:bg-gray-800 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-2xl p-4 flex flex-col items-center justify-center text-gray-500 dark:text-gray-400 hover:text-green-600 hover:border-green-600 dark:hover:text-green-500 dark:hover:border-green-500 transition-colors">
                <Plus className="w-8 h-8 mb-2" />
                <span className="font-medium">Adicionar Novo Cartão</span>
              </button>
              
              <div className="bg-gradient-to-br from-blue-800 to-blue-900 rounded-2xl p-5 shadow-md relative overflow-hidden text-white">
                <div className="absolute top-0 right-0 w-32 h-32 bg-white opacity-5 rounded-full -translate-y-1/2 translate-x-1/3"></div>
                <div className="absolute bottom-0 left-0 w-24 h-24 bg-white opacity-5 rounded-full translate-y-1/3 -translate-x-1/4"></div>
                
                <div className="flex justify-between items-start mb-6 relative z-10">
                  <div className="w-10 h-8 bg-yellow-400 rounded-md opacity-90"></div>
                  <div className="flex">
                    <div className="w-6 h-6 rounded-full bg-red-500 opacity-80"></div>
                    <div className="w-6 h-6 rounded-full bg-yellow-500 opacity-80 -ml-2"></div>
                  </div>
                </div>
                
                <div className="text-xl font-mono tracking-widest mb-2 relative z-10">
                  **** **** **** 1234
                </div>
                
                <div className="flex justify-between items-end relative z-10">
                  <div>
                    <div className="text-[10px] uppercase tracking-wider opacity-70 mb-1">Titular</div>
                    <div className="font-medium text-sm">MARIA S SANTOS</div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase tracking-wider opacity-70 mb-1">Validade</div>
                    <div className="font-medium text-sm">12/28</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="flex-1 overflow-y-auto flex flex-col bg-[#f8f9fa] dark:bg-gray-900">
            <div className={`bg-white dark:bg-gray-800 px-4 pt-6 pb-4 flex items-center gap-3 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-10`}>
              <button onClick={() => setActiveTab('profile')} className="text-gray-800 dark:text-gray-200">
                <ArrowLeft className="w-6 h-6" />
              </button>
              <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Configurações</h2>
            </div>
            <div className="p-4 space-y-4">
              <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 shadow-sm">
                <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-4 text-sm uppercase">Preferências</h3>
                
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                        {isDarkMode ? <Moon className="w-4 h-4 text-gray-600 dark:text-gray-300" /> : <Sun className="w-4 h-4 text-gray-600 dark:text-gray-300" />}
                      </div>
                      <div>
                        <div className="font-medium text-gray-900 dark:text-gray-100 text-sm">Modo Escuro</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">Aparência do aplicativo</div>
                      </div>
                    </div>
                    <button 
                      onClick={() => setIsDarkMode(!isDarkMode)}
                      className={`w-12 h-6 rounded-full p-1 transition-colors ${isDarkMode ? 'bg-green-500' : 'bg-gray-300 dark:bg-gray-600'}`}
                    >
                      <div className={`w-4 h-4 rounded-full bg-white transition-transform ${isDarkMode ? 'translate-x-6' : 'translate-x-0'}`}></div>
                    </button>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                        <Bell className="w-4 h-4 text-gray-600 dark:text-gray-300" />
                      </div>
                      <div>
                        <div className="font-medium text-gray-900 dark:text-gray-100 text-sm">Notificações</div>
                        <div className="text-xs text-gray-500 dark:text-gray-400">Ofertas e pedidos</div>
                      </div>
                    </div>
                    <button className="w-12 h-6 rounded-full p-1 transition-colors bg-green-500">
                      <div className="w-4 h-4 rounded-full bg-white transition-transform translate-x-6"></div>
                    </button>
                  </div>
                </div>
              </div>
              
              <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 shadow-sm">
                <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-4 text-sm uppercase">Conta</h3>
                
                <div className="space-y-4">
                  <div className="flex items-center justify-between cursor-pointer">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                        <ShieldCheck className="w-4 h-4 text-gray-600 dark:text-gray-300" />
                      </div>
                      <div className="font-medium text-gray-900 dark:text-gray-100 text-sm">Segurança e Senha</div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-400" />
                  </div>
                  
                  <div className="flex items-center justify-between cursor-pointer">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                        <Globe className="w-4 h-4 text-gray-600 dark:text-gray-300" />
                      </div>
                      <div className="font-medium text-gray-900 dark:text-gray-100 text-sm">Idioma</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-gray-500 dark:text-gray-400">Português (BR)</span>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'support' && (
          <div className="flex-1 overflow-y-auto flex flex-col bg-[#f8f9fa] dark:bg-gray-900">
            <div className={`bg-white dark:bg-gray-800 px-4 pt-6 pb-4 flex items-center gap-3 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-10`}>
              <button onClick={() => setActiveTab('profile')} className="text-gray-800 dark:text-gray-200">
                <ArrowLeft className="w-6 h-6" />
              </button>
              <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Ajuda e Suporte</h2>
            </div>
            <div className="p-4 space-y-4">
              <div className="bg-green-600 rounded-2xl p-6 text-white text-center shadow-sm">
                <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-90" />
                <h3 className="font-bold text-lg mb-2">Como podemos ajudar?</h3>
                <p className="text-sm text-green-100 mb-4">Nossa equipe está pronta para te atender 24 horas por dia.</p>
                <button 
                  onClick={async () => {
                    if (!user) {
                      alert('Faça login para enviar uma mensagem.');
                      return;
                    }
                    try {
                      await addDoc(collection(db, 'notifications'), {
                        userId: 'admin',
                        title: 'Nova Mensagem de Suporte',
                        message: `O usuário ${user.displayName || user.email} solicitou suporte no chat.`,
                        type: 'message',
                        read: false,
                        createdAt: new Date().toISOString()
                      });
                      alert('Mensagem enviada com sucesso! Um administrador entrará em contato em breve.');
                    } catch (error) {
                      handleFirestoreError(error, OperationType.CREATE, 'notifications');
                    }
                  }}
                  className="bg-white text-green-600 font-bold py-2.5 px-6 rounded-full text-sm w-full hover:bg-gray-50 transition-colors"
                >
                  INICIAR CHAT
                </button>
              </div>
              
              <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 shadow-sm">
                <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-4 text-sm uppercase">Dúvidas Frequentes</h3>
                
                <div className="space-y-4">
                  <div className="border-b border-gray-100 dark:border-gray-700 pb-3 cursor-pointer">
                    <div className="flex justify-between items-center mb-1">
                      <h4 className="font-medium text-gray-900 dark:text-gray-100 text-sm">Como rastrear meu pedido?</h4>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </div>
                  </div>
                  <div className="border-b border-gray-100 dark:border-gray-700 pb-3 cursor-pointer">
                    <div className="flex justify-between items-center mb-1">
                      <h4 className="font-medium text-gray-900 dark:text-gray-100 text-sm">Qual o prazo de entrega?</h4>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </div>
                  </div>
                  <div className="border-b border-gray-100 dark:border-gray-700 pb-3 cursor-pointer">
                    <div className="flex justify-between items-center mb-1">
                      <h4 className="font-medium text-gray-900 dark:text-gray-100 text-sm">Como solicitar um reembolso?</h4>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </div>
                  </div>
                  <div className="cursor-pointer">
                    <div className="flex justify-between items-center mb-1">
                      <h4 className="font-medium text-gray-900 dark:text-gray-100 text-sm">Formas de pagamento aceitas</h4>
                      <ChevronRight className="w-4 h-4 text-gray-400" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'admin' && (
          <div className="flex-1 overflow-y-auto flex flex-col bg-[#f8f9fa] dark:bg-gray-900 pb-20">
            <div className={`bg-white dark:bg-gray-800 p-4 pt-6 shadow-sm flex items-center gap-3 sticky top-0 z-10 border-b border-gray-100 dark:border-gray-700`}>
              <button onClick={() => setActiveTab('profile')} className="p-2 -ml-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors">
                <ArrowLeft className="w-6 h-6 text-gray-800 dark:text-gray-200" />
              </button>
              <h2 className="text-xl font-bold text-gray-900 dark:text-gray-100">Painel Admin</h2>
            </div>

            {/* Admin Tabs */}
            <div className="flex bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 overflow-x-auto hide-scrollbar">
              <button 
                onClick={() => setAdminTab('dashboard')} 
                className={`px-4 py-3 text-sm font-bold whitespace-nowrap border-b-2 transition-colors ${adminTab === 'dashboard' ? 'border-green-600 text-green-600' : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`}
              >
                Dashboard
              </button>
              <button 
                onClick={() => setAdminTab('products')} 
                className={`px-4 py-3 text-sm font-bold whitespace-nowrap border-b-2 transition-colors ${adminTab === 'products' ? 'border-green-600 text-green-600' : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`}
              >
                Produtos
              </button>
              <button 
                onClick={() => setAdminTab('offers')} 
                className={`px-4 py-3 text-sm font-bold whitespace-nowrap border-b-2 transition-colors ${adminTab === 'offers' ? 'border-green-600 text-green-600' : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`}
              >
                Ofertas
              </button>
              <button 
                onClick={() => setAdminTab('banners')} 
                className={`px-4 py-3 text-sm font-bold whitespace-nowrap border-b-2 transition-colors ${adminTab === 'banners' ? 'border-green-600 text-green-600' : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`}
              >
                Banners
              </button>
              <button 
                onClick={() => setAdminTab('orders')} 
                className={`px-4 py-3 text-sm font-bold whitespace-nowrap border-b-2 transition-colors ${adminTab === 'orders' ? 'border-green-600 text-green-600' : 'border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200'}`}
              >
                Pedidos
              </button>
            </div>

            <div className="p-4 flex-1 overflow-y-auto">
              {adminTab === 'dashboard' && (
                <div className="space-y-4">
                  <h3 className="font-bold text-gray-900 dark:text-gray-100 mb-2">Visão Geral</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
                      <div className="text-gray-500 text-xs font-bold mb-1">VENDAS (MÊS)</div>
                      <div className="text-xl font-black text-green-600">
                        {formatPrice(adminOrders
                          .filter(o => o.date && o.date.includes(new Date().toLocaleDateString('pt-BR').substring(3)))
                          .reduce((acc, o) => acc + o.total, 0))}
                      </div>
                    </div>
                    <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
                      <div className="text-gray-500 text-xs font-bold mb-1">PEDIDOS PENDENTES</div>
                      <div className="text-xl font-black text-orange-500">{adminOrders.filter(o => o.status === 'pending').length}</div>
                    </div>
                    <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
                      <div className="text-gray-500 text-xs font-bold mb-1">PRODUTOS ATIVOS</div>
                      <div className="text-xl font-black text-blue-500">{appProducts.length + appOfferProducts.length}</div>
                    </div>
                    <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
                      <div className="text-gray-500 text-xs font-bold mb-1">CLIENTES</div>
                      <div className="text-xl font-black text-purple-500">{allUsers.filter(u => u.role !== 'admin').length}</div>
                    </div>
                  </div>
                  
                  <h3 className="font-bold text-gray-900 dark:text-gray-100 mt-6 mb-2">Ações Rápidas</h3>
                  <div className="grid grid-cols-2 gap-3">
                    <button onClick={() => { setAdminTab('products'); setAdminModal({ isOpen: true, type: 'product', action: 'add', data: null }); }} className="bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 p-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 hover:bg-green-100 dark:hover:bg-green-900/40 transition-colors">
                      <Plus className="w-4 h-4" /> Novo Produto
                    </button>
                    <button onClick={() => { setAdminTab('offers'); setAdminModal({ isOpen: true, type: 'offer', action: 'add', data: null }); }} className="bg-orange-50 dark:bg-orange-900/20 text-orange-700 dark:text-orange-400 p-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 hover:bg-orange-100 dark:hover:bg-orange-900/40 transition-colors">
                      <Plus className="w-4 h-4" /> Nova Oferta
                    </button>
                  </div>
                </div>
              )}

              {adminTab === 'products' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center mb-2">
                    <h3 className="font-bold text-gray-900 dark:text-gray-100">Gerenciar Produtos</h3>
                    <div className="flex items-center gap-2">
                      <label className="bg-blue-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer hover:bg-blue-700 transition-colors">
                        <Cloud className="w-4 h-4" /> Importar
                        <input type="file" accept=".json,.csv" className="hidden" onChange={handleBulkUpload} />
                      </label>
                      <button 
                        onClick={() => setAdminModal({ isOpen: true, type: 'product', action: 'add', data: null })}
                        className="bg-green-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 hover:bg-green-700 transition-colors"
                      >
                        <Plus className="w-4 h-4" /> Novo
                      </button>
                    </div>
                  </div>
                  {appProducts.map(product => (
                    <div key={product.id} className="bg-white dark:bg-gray-800 p-3 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 flex items-center gap-3">
                      <img referrerPolicy="no-referrer" src={product.image} alt={product.name} className="w-12 h-12 object-contain rounded-md p-1" />
                      <div className="flex-1">
                        <h4 className="text-sm font-medium text-gray-900 dark:text-gray-100 line-clamp-1">{product.name}</h4>
                        <div className="text-xs text-gray-500">{product.category}</div>
                        <div className="font-bold text-green-600 mt-1">{formatPrice(product.price)}</div>
                      </div>
                      <div className="flex flex-col gap-2">
                        <button 
                          onClick={() => setAdminModal({ isOpen: true, type: 'product', action: 'edit', data: product })}
                          className="p-1.5 bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 rounded-lg"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => {
                            setConfirmModal({
                              isOpen: true,
                              message: "Tem certeza que deseja excluir este produto?",
                              onConfirm: async () => {
                                try {
                                  await deleteDoc(doc(db, 'products', product.id));
                                } catch (error) {
                                  handleFirestoreError(error, OperationType.DELETE, 'products');
                                }
                              }
                            });
                          }}
                          className="p-1.5 bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {adminTab === 'offers' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center mb-2">
                    <h3 className="font-bold text-gray-900 dark:text-gray-100">Gerenciar Ofertas</h3>
                    <button 
                      onClick={() => setAdminModal({ isOpen: true, type: 'offer', action: 'add', data: null })}
                      className="bg-orange-500 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" /> Nova
                    </button>
                  </div>
                  {appOfferProducts.map(product => (
                    <div key={product.id} className="bg-white dark:bg-gray-800 p-3 rounded-xl shadow-sm border border-orange-100 dark:border-orange-900/30 flex items-center gap-3">
                      <img referrerPolicy="no-referrer" src={product.image} alt={product.name} className="w-12 h-12 object-contain rounded-md p-1" />
                      <div className="flex-1">
                        <h4 className="text-sm font-medium text-gray-900 dark:text-gray-100 line-clamp-1">{product.name}</h4>
                        <div className="text-xs text-orange-500 font-bold">{product.tag || 'Oferta'}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="font-bold text-green-600">{formatPrice(product.price)}</span>
                          {product.oldPrice && <span className="text-xs text-gray-400 line-through">{formatPrice(product.oldPrice)}</span>}
                        </div>
                      </div>
                      <div className="flex flex-col gap-2">
                        <button 
                          onClick={() => setAdminModal({ isOpen: true, type: 'offer', action: 'edit', data: product })}
                          className="p-1.5 bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 rounded-lg"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button 
                          onClick={() => {
                            setConfirmModal({
                              isOpen: true,
                              message: "Tem certeza que deseja excluir esta oferta?",
                              onConfirm: async () => {
                                try {
                                  await deleteDoc(doc(db, 'offers', product.id));
                                } catch (error) {
                                  handleFirestoreError(error, OperationType.DELETE, 'offers');
                                }
                              }
                            });
                          }}
                          className="p-1.5 bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {adminTab === 'banners' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center mb-2">
                    <h3 className="font-bold text-gray-900 dark:text-gray-100">Gerenciar Banners</h3>
                    <button 
                      onClick={() => setAdminModal({ isOpen: true, type: 'banner', action: 'add', data: null })}
                      className="bg-purple-600 text-white px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1"
                    >
                      <Plus className="w-4 h-4" /> Novo
                    </button>
                  </div>
                  {appBanners.map(banner => (
                    <div key={banner.id} className="bg-white dark:bg-gray-800 p-3 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700 flex flex-col gap-3">
                      <div className={`w-full h-24 rounded-lg relative overflow-hidden ${banner.bgColor}`}>
                        {!banner.titleLine1 ? (
                          <img referrerPolicy="no-referrer" src={banner.image} className="w-full h-full object-cover" alt="Banner" />
                        ) : (
                          <>
                            <div className="absolute right-0 top-0 bottom-0 w-[55%] bg-black/20 z-0" style={{ clipPath: 'polygon(20% 0, 100% 0, 100% 100%, 0% 100%)' }}></div>
                            <img referrerPolicy="no-referrer" src={banner.image} className="absolute right-0 top-0 h-full w-[50%] object-cover z-10 mix-blend-overlay opacity-90" alt="" />
                            <div className="relative z-20 p-3">
                              <div className={`${banner.titleColor} font-black text-sm leading-tight`}>{banner.titleLine1} {banner.titleLine2}</div>
                              <div className="text-white text-[10px] font-bold mt-1">{banner.subtitle}</div>
                            </div>
                          </>
                        )}
                      </div>
                      <div className="flex justify-end gap-2">
                        <button 
                          onClick={() => setAdminModal({ isOpen: true, type: 'banner', action: 'edit', data: banner })}
                          className="px-3 py-1.5 bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400 rounded-lg text-xs font-bold flex items-center gap-1"
                        >
                          <Pencil className="w-3 h-3" /> Editar
                        </button>
                        <button 
                          onClick={() => {
                            setConfirmModal({
                              isOpen: true,
                              message: "Tem certeza que deseja excluir este banner?",
                              onConfirm: async () => {
                                try {
                                  await deleteDoc(doc(db, 'banners', banner.id));
                                } catch (error) {
                                  handleFirestoreError(error, OperationType.DELETE, 'banners');
                                }
                              }
                            });
                          }}
                          className="px-3 py-1.5 bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400 rounded-lg text-xs font-bold flex items-center gap-1"
                        >
                          <Trash2 className="w-3 h-3" /> Excluir
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {adminTab === 'orders' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center mb-2">
                    <h3 className="font-bold text-gray-900 dark:text-gray-100">Gerenciar Pedidos</h3>
                    <select 
                      value={adminOrderFilter} 
                      onChange={(e) => setAdminOrderFilter(e.target.value as any)}
                      className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg text-xs px-2 py-1.5 dark:text-white focus:outline-none focus:ring-2 focus:ring-green-500"
                    >
                      <option value="all">Todos</option>
                      <option value="pending">Pendentes</option>
                      <option value="approved">Aprovados</option>
                      <option value="delivered">Entregues</option>
                    </select>
                  </div>
                  {adminOrders.filter(o => adminOrderFilter === 'all' || o.status === adminOrderFilter).map(order => (
                    <div key={order.id} className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm border border-gray-100 dark:border-gray-700">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <div className="font-bold text-gray-900 dark:text-gray-100">{order.id}</div>
                          <div className="text-xs text-gray-500">{order.customer} • {order.items} itens</div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-green-600">{formatPrice(order.total)}</div>
                          <div className="text-xs text-gray-400">{order.date}</div>
                        </div>
                      </div>
                      
                      <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-gray-700">
                        <span className={`text-xs font-bold px-2 py-1 rounded-md ${
                          order.status === 'pending' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-500' :
                          order.status === 'approved' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400' :
                          'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400'
                        }`}>
                          {order.status === 'pending' ? 'Pendente' : order.status === 'approved' ? 'Aprovado' : 'Entregue'}
                        </span>
                        
                        {order.location && (
                          <a 
                            href={`https://www.google.com/maps/search/?api=1&query=${order.location.lat},${order.location.lng}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 text-xs font-bold text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            <MapPin className="w-3 h-3" />
                            Ver no Mapa
                          </a>
                        )}
                        
                        {order.status === 'pending' && (
                          <button 
                            onClick={async () => {
                              try {
                                await updateDoc(doc(db, 'orders', order.id), { status: 'approved' });
                                
                                await addDoc(collection(db, 'notifications'), {
                                  userId: order.userId,
                                  title: 'Pagamento Confirmado',
                                  message: `Seu pedido no valor de ${formatPrice(order.total)} foi aprovado e está sendo preparado!`,
                                  type: 'payment',
                                  read: false,
                                  createdAt: new Date().toISOString()
                                });
                              } catch (error) {
                                handleFirestoreError(error, OperationType.UPDATE, 'orders');
                              }
                            }}
                            className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold px-4 py-1.5 rounded-lg transition-colors"
                          >
                            Aprovar
                          </button>
                        )}
                        {order.status === 'approved' && (
                          <button 
                            onClick={async () => {
                              try {
                                await updateDoc(doc(db, 'orders', order.id), { status: 'delivered' });
                              } catch (error) {
                                handleFirestoreError(error, OperationType.UPDATE, 'orders');
                              }
                            }}
                            className="bg-green-600 hover:bg-green-700 text-white text-xs font-bold px-4 py-1.5 rounded-lg transition-colors"
                          >
                            Validar Entrega
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Confirm Modal */}
            {confirmModal.isOpen && (
              <div className="absolute inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-sm p-6 shadow-2xl text-center">
                  <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Trash2 className="w-8 h-8 text-red-600 dark:text-red-500" />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-2">Atenção</h3>
                  <p className="text-gray-600 dark:text-gray-400 mb-6">{confirmModal.message}</p>
                  <div className="flex gap-3">
                    <button 
                      onClick={() => setConfirmModal({ isOpen: false, message: '', onConfirm: () => {} })}
                      className="flex-1 py-3 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-xl font-bold"
                    >
                      Cancelar
                    </button>
                    <button 
                      onClick={() => {
                        confirmModal.onConfirm();
                        setConfirmModal({ isOpen: false, message: '', onConfirm: () => {} });
                      }}
                      className="flex-1 py-3 bg-red-600 text-white rounded-xl font-bold"
                    >
                      Excluir
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Alert Modal */}
            {alertModal.isOpen && (
              <div className="absolute inset-0 z-[80] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-sm p-6 shadow-2xl text-center">
                  <div className="w-16 h-16 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Info className="w-8 h-8 text-blue-600 dark:text-blue-500" />
                  </div>
                  <h3 className="text-xl font-bold text-gray-900 dark:text-gray-100 mb-2">Aviso</h3>
                  <p className="text-gray-600 dark:text-gray-400 mb-6">{alertModal.message}</p>
                  <button 
                    onClick={() => setAlertModal({ isOpen: false, message: '' })}
                    className="w-full py-3 bg-blue-600 text-white rounded-xl font-bold"
                  >
                    OK
                  </button>
                </div>
              </div>
            )}

            {/* Admin Modal */}
            {adminModal.isOpen && (
              <div className="absolute inset-0 z-[70] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
                <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-sm p-5 shadow-2xl max-h-[90vh] overflow-y-auto">
                  <div className="flex justify-between items-center mb-4">
                    <h3 className="text-lg font-bold text-gray-900 dark:text-gray-100">
                      {adminModal.action === 'add' ? 'Adicionar' : 'Editar'} {adminModal.type === 'product' ? 'Produto' : adminModal.type === 'offer' ? 'Oferta' : 'Banner'}
                    </h3>
                    <button onClick={() => setAdminModal({ isOpen: false, type: null, action: 'add', data: null })} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                  
                  <form onSubmit={async (e) => {
                    e.preventDefault();
                    setIsUploadingImage(true);
                    const formData = new FormData(e.currentTarget);
                    
                    try {
                      let imageUrl = formData.get('image') as string;
                      const fileInput = e.currentTarget.querySelector('input[type="file"]') as HTMLInputElement;
                      const file = fileInput?.files?.[0];
                      
                      if (file) {
                        try {
                          imageUrl = await compressImage(file);
                        } catch (error: any) {
                          console.error("Image compression error:", error);
                          alert("Erro ao processar a imagem. Usando URL padrão/fornecida.");
                        }
                      }

                      if (!imageUrl) {
                        imageUrl = 'https://images.unsplash.com/photo-1542838132-92c53300491e?w=400&q=80';
                      }

                      if (adminModal.type === 'product') {
                        const newProduct = {
                          name: formData.get('name') as string,
                          price: parseFloat((formData.get('price') as string).replace(',', '.')),
                          category: formData.get('category') as string,
                          unit: formData.get('unit') as string || 'un',
                          description: formData.get('description') as string || '',
                          image: imageUrl,
                          ...(adminModal.action === 'edit' && adminModal.data.rank !== undefined ? { rank: adminModal.data.rank } : {})
                        };
                        if (adminModal.action === 'add') {
                          await addDoc(collection(db, 'products'), newProduct);
                        } else {
                          await updateDoc(doc(db, 'products', adminModal.data.id), newProduct);
                        }
                      } 
                      else if (adminModal.type === 'offer') {
                        const newOffer = {
                          name: formData.get('name') as string,
                          price: parseFloat((formData.get('price') as string).replace(',', '.')),
                          oldPrice: formData.get('oldPrice') ? parseFloat((formData.get('oldPrice') as string).replace(',', '.')) : undefined,
                          category: formData.get('category') as string,
                          unit: formData.get('unit') as string || 'un',
                          description: formData.get('description') as string || '',
                          image: imageUrl,
                          tag: formData.get('tag') as string || 'Oferta',
                          tagColor: adminModal.action === 'edit' ? (adminModal.data.tagColor || 'bg-orange-500 text-white') : 'bg-orange-500 text-white'
                        };
                        // Remove undefined fields
                        Object.keys(newOffer).forEach(key => newOffer[key as keyof typeof newOffer] === undefined && delete newOffer[key as keyof typeof newOffer]);
                        
                        if (adminModal.action === 'add') {
                          await addDoc(collection(db, 'offers'), newOffer);
                        } else {
                          await updateDoc(doc(db, 'offers', adminModal.data.id), newOffer);
                        }
                      }
                      else if (adminModal.type === 'banner') {
                        const newBanner = {
                          titleLine1: formData.get('titleLine1') as string,
                          titleLine2: formData.get('titleLine2') as string,
                          subtitle: formData.get('subtitle') as string,
                          bgColor: formData.get('bgColor') as string || 'bg-blue-600',
                          titleColor: formData.get('titleColor') as string || 'text-white',
                          image: imageUrl
                        };
                        if (adminModal.action === 'add') {
                          await addDoc(collection(db, 'banners'), newBanner);
                        } else {
                          await updateDoc(doc(db, 'banners', adminModal.data.id), newBanner);
                        }
                      }
                      setAdminModal({ isOpen: false, type: null, action: 'add', data: null });
                    } catch (error: any) {
                      console.error("Submit error:", error);
                      alert("Erro ao salvar: " + (error.message || "Erro desconhecido"));
                      handleFirestoreError(error, adminModal.action === 'add' ? OperationType.CREATE : OperationType.UPDATE, adminModal.type === 'product' ? 'products' : adminModal.type === 'offer' ? 'offers' : 'banners');
                    } finally {
                      setIsUploadingImage(false);
                    }
                  }} className="space-y-3">
                    
                    {(adminModal.type === 'product' || adminModal.type === 'offer') && (
                      <>
                        <div>
                          <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Nome</label>
                          <input required name="name" defaultValue={adminModal.data?.name} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm dark:bg-gray-700 dark:text-white" />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Preço (R$)</label>
                            <input required type="number" step="0.01" name="price" defaultValue={adminModal.data?.price} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm dark:bg-gray-700 dark:text-white" />
                          </div>
                          {adminModal.type === 'offer' && (
                            <div>
                              <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Preço Antigo</label>
                              <input type="number" step="0.01" name="oldPrice" defaultValue={adminModal.data?.oldPrice} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm dark:bg-gray-700 dark:text-white" />
                            </div>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Categoria</label>
                            <input required name="category" defaultValue={adminModal.data?.category} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm dark:bg-gray-700 dark:text-white" />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Unidade (ex: kg, un)</label>
                            <input required name="unit" defaultValue={adminModal.data?.unit || 'un'} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm dark:bg-gray-700 dark:text-white" />
                          </div>
                        </div>
                        {adminModal.type === 'offer' && (
                          <div>
                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Tag (ex: LEVE MAIS)</label>
                            <input name="tag" defaultValue={adminModal.data?.tag} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm dark:bg-gray-700 dark:text-white" />
                          </div>
                        )}
                        <div>
                          <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                            {adminModal.type === 'offer' ? 'Descrição da Oferta' : 'Descrição do Produto'}
                          </label>
                          <textarea name="description" defaultValue={adminModal.data?.description} rows={3} placeholder="Descrição detalhada..." className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm dark:bg-gray-700 dark:text-white resize-none"></textarea>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                            {adminModal.type === 'offer' ? 'Imagem da Oferta' : 'Imagem do Produto'}
                          </label>
                          <div className="space-y-2">
                            <input type="file" accept="image/*" className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-green-50 file:text-green-700 hover:file:bg-green-100 dark:file:bg-green-900/30 dark:file:text-green-400" />
                            <div className="text-xs text-gray-500 dark:text-gray-400 text-center">OU</div>
                            <input name="image" placeholder="Cole a URL da imagem aqui" defaultValue={adminModal.data?.image} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm dark:bg-gray-700 dark:text-white" />
                          </div>
                        </div>
                      </>
                    )}

                    {adminModal.type === 'banner' && (
                      <>
                        <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 rounded-lg text-xs">
                          <strong>Dica:</strong> Para usar uma imagem que ocupe o banner inteiro (ex: 1000x400), deixe o <strong>Título Linha 1</strong> em branco.
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Título Linha 1</label>
                            <input name="titleLine1" defaultValue={adminModal.data?.titleLine1} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm dark:bg-gray-700 dark:text-white" />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Título Linha 2</label>
                            <input name="titleLine2" defaultValue={adminModal.data?.titleLine2} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm dark:bg-gray-700 dark:text-white" />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Subtítulo</label>
                          <input name="subtitle" defaultValue={adminModal.data?.subtitle} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm dark:bg-gray-700 dark:text-white" />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Cor de Fundo</label>
                            <input name="bgColor" defaultValue={adminModal.data?.bgColor || 'bg-blue-600'} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm dark:bg-gray-700 dark:text-white" />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Cor do Título</label>
                            <input name="titleColor" defaultValue={adminModal.data?.titleColor || 'text-white'} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm dark:bg-gray-700 dark:text-white" />
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">Imagem do Banner</label>
                          <div className="space-y-2">
                            <input type="file" accept="image/*" className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-green-50 file:text-green-700 hover:file:bg-green-100 dark:file:bg-green-900/30 dark:file:text-green-400" />
                            <div className="text-xs text-gray-500 dark:text-gray-400 text-center">OU</div>
                            <input name="image" placeholder="Cole a URL da imagem aqui" defaultValue={adminModal.data?.image} className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm dark:bg-gray-700 dark:text-white" />
                          </div>
                        </div>
                      </>
                    )}

                    <div className="pt-4 flex gap-3">
                      <button type="button" onClick={() => setAdminModal({ isOpen: false, type: null, action: 'add', data: null })} className="flex-1 py-2.5 bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-xl font-bold text-sm" disabled={isUploadingImage}>
                        Cancelar
                      </button>
                      <button type="submit" className="flex-1 py-2.5 bg-green-600 text-white rounded-xl font-bold text-sm disabled:opacity-50 flex items-center justify-center gap-2" disabled={isUploadingImage}>
                        {isUploadingImage ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            Enviando...
                          </>
                        ) : (
                          'Salvar'
                        )}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Bottom Navigation */}
        {!['checkout', 'orders', 'lists', 'addresses', 'cards', 'settings', 'support'].includes(activeTab) && (
          <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-[#1a202c] dark:bg-gray-950 text-gray-400 flex justify-around items-center py-3 px-2 z-50 rounded-t-3xl shadow-[0_-4px_10px_rgba(0,0,0,0.1)]">
            <button onClick={() => setActiveTab('home')} className={`flex flex-col items-center gap-1 ${activeTab === 'home' ? 'text-green-500' : 'hover:text-white'}`}>
              <Home className="w-6 h-6" />
              <span className="text-[10px] font-medium">Início</span>
            </button>
            <button onClick={() => setActiveTab('search')} className={`flex flex-col items-center gap-1 ${activeTab === 'search' ? 'text-green-500' : 'hover:text-white'}`}>
              <Search className="w-6 h-6" />
              <span className="text-[10px] font-medium">Buscar</span>
            </button>
            <button onClick={() => setActiveTab('cart')} className={`flex flex-col items-center gap-1 relative ${activeTab === 'cart' ? 'text-green-500' : 'hover:text-white'}`}>
              <ShoppingCart className="w-6 h-6" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-2 bg-red-500 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center">
                  {cartCount}
                </span>
              )}
              <span className="text-[10px] font-medium">Carrinho</span>
            </button>
            <button onClick={() => setActiveTab('offers')} className={`flex flex-col items-center gap-1 ${activeTab === 'offers' ? 'text-green-500' : 'hover:text-white'}`}>
              <Tag className="w-6 h-6" />
              <span className="text-[10px] font-medium">Ofertas</span>
            </button>
            <button onClick={() => setActiveTab('profile')} className={`flex flex-col items-center gap-1 ${activeTab === 'profile' ? 'text-green-500' : 'hover:text-white'}`}>
              <User className="w-6 h-6" />
              <span className="text-[10px] font-medium">Perfil</span>
            </button>
            {userRole === 'admin' && (
              <button onClick={() => { setActiveTab('admin'); setAdminTab('dashboard'); }} className={`flex flex-col items-center gap-1 ${activeTab === 'admin' ? 'text-green-500' : 'hover:text-white'}`}>
                <ShieldCheck className="w-6 h-6" />
                <span className="text-[10px] font-medium">Admin</span>
              </button>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
