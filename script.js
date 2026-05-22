const firebaseConfig = {
    apiKey: "AIzaSyCARPqjaTNbfokyWLBEm6dU6tTeeq1C5cs",
    authDomain: "webquanan-da44b.firebaseapp.com",
    databaseURL: "https://webquanan-da44b-default-rtdb.firebaseio.com",
    projectId: "webquanan-da44b",
    storageBucket: "webquanan-da44b.firebasestorage.app",
    messagingSenderId: "385784769658",
    appId: "1:385784769658:web:fc097c7ace4228a991ffc3"
};

firebase.initializeApp(firebaseConfig);
const database = firebase.database();

const defaultProducts = [
    { id: 1, name: "Mì Trộn Hải Sản Cay", price: 45000, category: "mon-nuoc", img: "https://images.unsplash.com/photo-1608897013039-887f21d8c804?w=500" },
    { id: 2, name: "Chân Gà Sả Tắc", price: 50000, category: "mon-kho", img: "https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=500" },
    { id: 3, name: "Combo Xiên Chiên", price: 35000, category: "mon-kho", img: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=500" },
    { id: 4, name: "Trà Sữa Trân Châu Lớn", price: 30000, category: "do-uong", img: "https://images.unsplash.com/photo-1541658016709-82535e94bc69?w=500" },
    { id: 5, name: "Bánh Mì Dân Tổ", price: 35000, category: "mon-kho", img: "https://images.unsplash.com/photo-1509722747041-616f39b57569?w=500" },
    { id: 6, name: "Khoai Tây Lắc Phô Mai", price: 25000, category: "mon-kho", img: "https://images.unsplash.com/photo-1573080496219-bb080dd4f877?w=500" }
];

let products = [];
let cart = [];
const shippingFee = 15000;
let fakeOrdersDatabase = {};
let usersDatabase = [];
let reviewsDatabase = {};

let currentUser = null;
let currentGeneratedOTP = null;
let tempRegisterData = {};
let adminSelectedChatPhone = null;
let globalShopStatus = "open";

function initFirebaseRealtime() {
    database.ref('setting/shopStatus').on('value', function(snapshot) {
        const status = snapshot.val();
        globalShopStatus = status ? status : "open";
        
        const userBadge = document.getElementById("shopStatus");
        const closedNotice = document.getElementById("shopClosedNotice");
        const homeCtaBtn = document.getElementById("homeCtaBtn");

        if (userBadge) {
            if (globalShopStatus === "open") {
                userBadge.textContent = "Đang mở cửa";
                userBadge.style.borderColor = "#10ac84";
                userBadge.style.color = "#10ac84";
                if(closedNotice) closedNotice.style.display = "none";
                if(homeCtaBtn) {
                    homeCtaBtn.textContent = "Xem Menu Ngay";
                    homeCtaBtn.style.backgroundColor = "var(--primary)";
                }
            } else {
                userBadge.textContent = "Đã đóng cửa";
                userBadge.style.borderColor = "#ee5253";
                userBadge.style.color = "#ee5253";
                if(closedNotice) closedNotice.style.display = "block";
                if(homeCtaBtn) {
                    homeCtaBtn.textContent = "Quán Đang Đóng Cửa";
                    homeCtaBtn.style.backgroundColor = "#555";
                }
            }
        }

        const adminBtn = document.getElementById("adminToggleShopStatusBtn");
        if (adminBtn) {
            if (globalShopStatus === "open") {
                adminBtn.textContent = "Đang mở cửa";
                adminBtn.style.backgroundColor = "#10ac84";
            } else {
                adminBtn.textContent = "Đã đóng cửa";
                adminBtn.style.backgroundColor = "#ee5253";
            }
        }
    });

    database.ref('products').on('value', function(snapshot) {
        const data = snapshot.val();
        if (data) {
            products = Object.values(data);
        } else {
            for (let i = 0; i < defaultProducts.length; i++) {
                database.ref('products/' + defaultProducts[i].id).set(defaultProducts[i]);
            }
            products = defaultProducts;
        }
        if (document.getElementById("menuContainer")) filterProducts();
        if (document.getElementById("adminProductManageContainer")) adminRenderProductManage();
    });

    database.ref('reviews').on('value', function(snapshot) {
        reviewsDatabase = snapshot.val() || {};
        if (document.getElementById("menuContainer")) filterProducts();
    });

    database.ref('orders').on('value', function(snapshot) {
        const data = snapshot.val();
        fakeOrdersDatabase = data ? data : {};
        const trackResultBox = document.getElementById("trackResult");
        if (trackResultBox && trackResultBox.style.display === "block") trackOrder();
        if (document.getElementById("adminOrdersContainer")) adminRenderOrders();
    });

    database.ref('users').on('value', function(snapshot) {
        const data = snapshot.val();
        if (data) usersDatabase = Object.values(data);
        if (document.getElementById("adminUsersContainer")) adminRenderUsers();
    });

    initChatSystemRealtime();
}

function adminToggleShopStatus() {
    const nextStatus = (globalShopStatus === "open") ? "closed" : "open";
    database.ref('setting/shopStatus').set(nextStatus);
}

function switchPage(pageId) {
    const overlay = document.getElementById("pageOverlay");
    if (!overlay) return;
    overlay.classList.add("trigger");

    setTimeout(function() {
        const pages = document.getElementsByClassName("page-section");
        for (let i = 0; i < pages.length; i++) { pages[i].classList.remove("active"); }
        document.getElementById(pageId).classList.add("active");

        const links = document.getElementsByClassName("nav-link");
        for (let i = 0; i < links.length; i++) { links[i].classList.remove("active"); }

        const activeLinks = document.getElementsByClassName("nav-link");
        for(let i = 0; i < activeLinks.length; i++) {
            if(activeLinks[i].getAttribute("onclick") && activeLinks[i].getAttribute("onclick").includes(pageId)) {
                activeLinks[i].classList.add("active");
            }
        }
        setTimeout(function() { overlay.classList.remove("trigger"); }, 100);
    }, 400);
}

function filterProducts() {
    const container = document.getElementById("menuContainer");
    if (!container) return;
    const searchVal = document.getElementById("searchInp").value.toLowerCase();
    const catVal = document.getElementById("categoryFilter").value;
    const priceVal = document.getElementById("priceFilter").value;
    
    container.innerHTML = "";

    for (let i = 0; i < products.length; i++) {
        const item = products[i];
        if (!item) continue;
        const matchSearch = item.name.toLowerCase().includes(searchVal);
        const matchCat = (catVal === "all") || (item.category === catVal);
        
        let matchPrice = true;
        if (priceVal === "low") matchPrice = item.price < 35000;
        if (priceVal === "high") matchPrice = item.price >= 35000;

        if (matchSearch && matchCat && matchPrice) {
            let reviewsHTML = "";
            if (reviewsDatabase[item.id]) {
                const itemReviews = reviewsDatabase[item.id];
                for (let rKey in itemReviews) {
                    reviewsHTML += `
                        <div class="review-comment-item">
                            <strong>${itemReviews[rKey].reviewer}:</strong> ${itemReviews[rKey].comment}
                        </div>
                    `;
                }
            } else {
                reviewsHTML = `<div style="font-size:11px; color:#555; text-align:left;">Chưa có đánh giá nào cho món này.</div>`;
            }

            container.innerHTML += `
                <div class="product-card">
                    <img src="${item.img}" class="product-img" alt="${item.name}">
                    <div class="product-info">
                        <div class="product-title">${item.name}</div>
                        <div class="product-price">${item.price.toLocaleString()}đ</div>
                        <button class="add-btn" onclick="addToCart(${item.id})">Thêm vào giỏ</button>
                        
                        <div class="reviews-section-wrapper">
                            <div style="font-size:11px; font-weight:bold; color:var(--primary); margin-bottom:5px; text-transform:uppercase;">⭐ Đánh giá (${reviewsDatabase[item.id] ? Object.keys(reviewsDatabase[item.id]).length : 0})</div>
                            ${reviewsHTML}
                        </div>
                    </div>
                </div>
            `;
        }
    }
}

function sendOTP() {
    const name = document.getElementById("regName").value.trim();
    const phone = document.getElementById("regPhone").value.trim();

    if (!name || !phone) {
        alert("Vui lòng nhập đầy đủ Họ tên và Số điện thoại!");
        return;
    }

    if (isNaN(phone)) {
        alert("Số điện thoại bắt buộc phải là các ký tự số! Vui lòng kiểm tra lại.");
        return;
    }

    if (phone === "123") {
        alert("Vui lòng sử dụng ô Đăng Nhập Quyền Admin ở bên dưới!");
        return;
    }

    const vnf_regex = /((03|05|07|08|09)+([0-9]{8})\b)/g;
    if (vnf_regex.test(phone) === false) {
        alert("Số điện thoại không đúng định dạng Việt Nam! Vui lòng kiểm tra lại.");
        return;
    }

    currentGeneratedOTP = Math.floor(1000 + Math.random() * 9000);
    tempRegisterData = { name: name, phone: phone };
    document.getElementById("otpVerificationZone").style.display = "block";
    
    const smsBox = document.getElementById("smsBox");
    smsBox.innerHTML = "💬 [SMS ĐÃ GỬI] Mã xác thực OTP của bạn tại Xì Sụp Quán là: <span style='font-size:18px; color:#ff9f43;'> " + currentGeneratedOTP + "</span>";
}

function verifyOTP() {
    const enteredOTP = +document.getElementById("otpInput").value;

    if (enteredOTP === currentGeneratedOTP) {
        let role = "User";
        currentUser = { name: tempRegisterData.name, phone: tempRegisterData.phone, role: role, address: "" };
        
        let userExists = false;
        for (let i = 0; i < usersDatabase.length; i++) {
            if (usersDatabase[i].phone === tempRegisterData.phone) {
                userExists = true;
                break;
            }
        }
        
        if (!userExists) {
            const currentTime = new Date().toLocaleTimeString().substring(0, 5);
            database.ref('users/' + tempRegisterData.phone).set({
                name: tempRegisterData.name,
                phone: tempRegisterData.phone,
                role: role,
                joinTime: currentTime,
                address: ""
            });
        }

        alert("Xác thực thành công!");
        document.getElementById("regName").value = "";
        document.getElementById("regPhone").value = "";
        document.getElementById("otpInput").value = "";
        document.getElementById("otpVerificationZone").style.display = "none";
        
        updateAuthUI();
        switchPage("checkoutPage");
        document.getElementById("orderName").value = currentUser.name;
        document.getElementById("orderPhone").value = currentUser.phone;
        
        initChatSystemRealtime();
    } else {
        alert("Mã OTP không chính xác!");
    }
}

function adminDirectLogin() {
    const adminPhone = document.getElementById("adminLoginPhone").value.trim();

    if (!adminPhone) {
        alert("Vui lòng nhập số điện thoại truy cập Admin!");
        return;
    }

    if (isNaN(adminPhone)) {
        alert("Số điện thoại bắt buộc phải là số!");
        return;
    }

    if (adminPhone === "123") {
        alert("Đăng nhập quyền Admin thành công! Hệ thống tự động bỏ qua mã xác thực OTP.");
        document.getElementById("adminLoginPhone").value = "";
        window.location.href = "admin.html";
    } else {
        alert("Sai số điện thoại Admin hoặc không có quyền truy cập hệ thống!");
    }
}

function updateAuthUI() {
    const authForm = document.getElementById("authForm");
    const loggedInDashboard = document.getElementById("loggedInDashboard");
    const accountTab = document.getElementById("accountTab");

    if (currentUser) {
        if(authForm) authForm.style.display = "none";
        if(loggedInDashboard) loggedInDashboard.style.display = "block";
        if(accountTab) accountTab.textContent = "👤 " + currentUser.name;
        if(document.getElementById("userDisplayName")) document.getElementById("userDisplayName").textContent = currentUser.name;
        if(document.getElementById("userDisplayPhone")) document.getElementById("userDisplayPhone").textContent = currentUser.phone;
    } else {
        if(authForm) authForm.style.display = "block";
        if(loggedInDashboard) loggedInDashboard.style.display = "none";
        if(accountTab) accountTab.textContent = "Đăng Ký";
    }
}

function logout() {
    currentUser = null;
    currentGeneratedOTP = null;
    tempRegisterData = {};
    updateAuthUI();
    alert("Đã đăng xuất!");
    switchPage("homePage");
}

function toggleChatWindow() {
    if (!currentUser) {
        alert("Vui lòng Đăng Ký / Đăng Nhập thành viên trước khi trò chuyện với Quán!");
        switchPage("accountPage");
        return;
    }
    const chatBody = document.getElementById("chatBody");
    if(!chatBody) return;
    if (chatBody.style.display === "none") {
        chatBody.style.display = "flex";
        document.getElementById("chatNotifCount").style.display = "none";
        document.getElementById("chatNotifCount").textContent = "0";
    } else {
        chatBody.style.display = "none";
    }
}

function closeChatWidgetComplete() {
    const chatBody = document.getElementById("chatBody");
    if (chatBody) {
        chatBody.style.display = "none";
    }
}

function toggleAdminChatPanelContent() {
    const layout = document.getElementById("adminChatLayoutContent");
    if (!layout) return;
    if (layout.style.display === "none") {
        layout.style.display = "flex";
    } else {
        layout.style.display = "none";
    }
}

function initChatSystemRealtime() {
    if (document.getElementById("chatMessagesContainer")) {
        const clientPhone = currentUser ? currentUser.phone : "Khach_An_Danh";
        database.ref('chats/' + clientPhone).on('value', function(snapshot) {
            const messagesData = snapshot.val();
            const container = document.getElementById("chatMessagesContainer");
            container.innerHTML = "";
            
            if (messagesData) {
                for (let key in messagesData) {
                    const msg = messagesData[key];
                    const senderClass = msg.sender === "Admin" ? "msg-admin" : "msg-user";
                    container.innerHTML += `<div class="msg-bubble ${senderClass}">${msg.text}</div>`;
                }
                container.scrollTop = container.scrollHeight;
                
                if (document.getElementById("chatBody").style.display === "none") {
                    document.getElementById("chatNotifCount").style.display = "inline-block";
                    document.getElementById("chatNotifCount").textContent = "!";
                }
            }
        });
    }

    if (document.getElementById("adminChatThreadsList")) {
        database.ref('chats').on('value', function(snapshot) {
            const allChats = snapshot.val() || {};
            const threadsList = document.getElementById("adminChatThreadsList");
            threadsList.innerHTML = "";
            
            for (let phone in allChats) {
                const activeClass = (phone === adminSelectedChatPhone) ? "active" : "";
                threadsList.innerHTML += `<div class="chat-thread-tab ${activeClass}" onclick="adminSelectChatThread('${phone}')">📱 SĐT: ${phone}</div>`;
            }
            
            if (adminSelectedChatPhone && allChats[adminSelectedChatPhone]) {
                adminRenderCurrentChatMessages(allChats[adminSelectedChatPhone]);
            }
        });
    }
}

function userSendChatMessage() {
    if (!currentUser) return;
    const inputEl = document.getElementById("chatInputMessage");
    const text = inputEl.value.trim();
    if (!text) return;

    database.ref('chats/' + currentUser.phone).push().set({
        sender: "User",
        text: text,
        time: new Date().toLocaleTimeString()
    });
    inputEl.value = "";
}

function handleChatKeyPress(e) {
    if (e.key === 'Enter') userSendChatMessage();
}

function adminSelectChatThread(phone) {
    adminSelectedChatPhone = phone;
    document.getElementById("adminChatCurrentHeader").textContent = "Đang chat với: " + phone;
    
    const tabs = document.getElementsByClassName("chat-thread-tab");
    for (let i = 0; i < tabs.length; i++) {
        tabs[i].classList.remove("active");
        if (tabs[i].textContent.includes(phone)) tabs[i].classList.add("active");
    }

    database.ref('chats/' + phone).once('value', function(snapshot) {
        adminRenderCurrentChatMessages(snapshot.val());
    });
}

function adminRenderCurrentChatMessages(messagesData) {
    const container = document.getElementById("adminChatMessagesContainer");
    if (!container) return;
    container.innerHTML = "";
    
    if (messagesData) {
        for (let key in messagesData) {
            const msg = messagesData[key];
            const senderClass = msg.sender === "Admin" ? "msg-user" : "msg-admin";
            container.innerHTML += `<div class="msg-bubble ${senderClass}"><strong>${msg.sender}:</strong> ${msg.text}</div>`;
        }
        container.scrollTop = container.scrollHeight;
    }
}

function adminSendReplyMessage() {
    if (!adminSelectedChatPhone) {
        alert("Vui lòng chọn một phòng chat bên cột trái!");
        return;
    }
    const inputEl = document.getElementById("adminChatInput");
    const text = inputEl.value.trim();
    if (!text) return;

    database.ref('chats/' + adminSelectedChatPhone).push().set({
        sender: "Admin",
        text: text,
        time: new Date().toLocaleTimeString()
    });
    inputEl.value = "";
}

function handleAdminChatKeyPress(e) {
    if (e.key === 'Enter') adminSendReplyMessage();
}

function adminAddNewProduct() {
    const name = document.getElementById("adminProdName").value;
    const price = +document.getElementById("adminProdPrice").value;
    const category = document.getElementById("adminProdCat").value;
    let imgLink = document.getElementById("adminProdImg").value.trim();

    if (!name || !price) {
        alert("Vui lòng điền tên món ăn và giá tiền hợp lệ!");
        return;
    }

    if (!imgLink) {
        imgLink = "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=500";
    }

    const newId = Date.now();
    database.ref('products/' + newId).set({ 
        id: newId, 
        name: name, 
        price: price, 
        category: category, 
        img: imgLink 
    });
    
    alert("Đã thêm món ăn mới qua link URL thành công!");
    resetAdminProductForm();
}

function resetAdminProductForm() {
    document.getElementById("adminProdName").value = "";
    document.getElementById("adminProdPrice").value = "";
    document.getElementById("adminProdImg").value = "";
}

function adminRenderProductManage() {
    const container = document.getElementById("adminProductManageContainer");
    if (!container) return;
    container.innerHTML = "";
    
    for (let i = 0; i < products.length; i++) {
        const item = products[i];
        if (!item) continue;
        container.innerHTML += `
            <div class="admin-manage-item">
                <span class="item-name">${item.name}</span>
                <div class="item-controls">
                    <div class="price-input-wrapper">
                        <input type="text" id="editPrice_${item.id}" value="${item.price}">
                        <span class="unit">đ</span>
                    </div>
                    <button class="admin-action-btn btn-save" onclick="adminUpdateProductPrice(${item.id})">Lưu</button>
                    <button class="admin-action-btn btn-delete" onclick="adminDeleteProduct(${item.id})">Xóa</button>
                </div>
            </div>
        `;
    }
}

function adminUpdateProductPrice(id) {
    const inputEl = document.getElementById("editPrice_" + id);
    const newPrice = +inputEl.value;
    if (!newPrice || newPrice <= 0) {
        alert("Vui lòng nhập mức giá tiền hợp lệ!");
        return;
    }
    database.ref('products/' + id).update({ price: newPrice });
    alert("Đã cập nhật giá món ăn thành công!");
}

function adminDeleteProduct(id) {
    if (confirm("Bạn có chắc chắn muốn xóa món này không?")) {
        database.ref('products/' + id).remove();
        alert("Đã xóa món ăn thành công!");
    }
}

function adminRenderOrders() {
    const container = document.getElementById("adminOrdersContainer");
    if (!container) return;
    container.innerHTML = "";
    
    for (let phone in fakeOrdersDatabase) {
        const order = fakeOrdersDatabase[phone];
        if (!order) continue;
        
        let itemsListHTML = "";
        if (order.orderedItems && order.orderedItems.length > 0) {
            for (let i = 0; i < order.orderedItems.length; i++) {
                let currentItem = order.orderedItems[i];
                itemsListHTML += `<li style="margin-left:15px; margin-top:2px; color:var(--primary);">• ${currentItem.name} (x${currentItem.quantity}) - ${(currentItem.price * currentItem.quantity).toLocaleString()}đ</li>`;
            }
        } else if (order.orderedItems) {
            let itemArray = Object.values(order.orderedItems);
            if(itemArray.length > 0) {
                for (let i = 0; i < itemArray.length; i++) {
                    let currentItem = itemArray[i];
                    itemsListHTML += `<li style="margin-left:15px; margin-top:2px; color:var(--primary);">• ${currentItem.name} (x${currentItem.quantity}) - ${(currentItem.price * currentItem.quantity).toLocaleString()}đ</li>`;
                }
            } else {
                itemsListHTML = `<li style="margin-left:15px; color:#ee5253;">• Không đọc được chi tiết món ăn</li>`;
            }
        } else {
            itemsListHTML = `<li style="margin-left:15px; color:#ee5253;">• Không đọc được chi tiết món ăn</li>`;
        }

        let controlButtonsHTML = "";
        if (order.status === "Chờ duyệt đơn... ⏳") {
            controlButtonsHTML = `
                <button class="add-btn" style="padding:6px; font-size:11px; border-color:#dfb76c; color:#dfb76c;" onclick="adminAcceptOrder('${phone}')">Nhận Đơn 👍</button>
                <button class="add-btn" style="padding:6px; font-size:11px; border-color:#ee5253; color:#ee5253;" onclick="adminRejectOrder('${phone}')">Từ Chối 👎</button>
            `;
        } else if (order.status === "Đơn hàng bị từ chối (Quán bận/Hết món) ❌" || order.status === "Đơn hàng đã bị hủy bởi hệ thống ❌") {
            database.ref('orders/' + phone).remove();
            continue;
        } else {
            controlButtonsHTML = `
                <button class="add-btn" style="padding:6px; font-size:11px;" onclick="adminChangeOrderStatus('${phone}', 'Đang giao hàng 🚀')">Giao Hàng</button>
                <button class="add-btn" style="padding:6px; font-size:11px; border-color:#10ac84; color:#10ac84;" onclick="adminCompleteAndRemoveOrder('${phone}')">Hoàn Thành</button>
                <button class="add-btn" style="padding:6px; font-size:11px; border-color:#ee5253; color:#ee5253;" onclick="adminCancelOrderDirectly('${phone}')">Hủy Đơn ❌</button>
            `;
        }

        container.innerHTML += `
            <div style="background:var(--bg-primary); padding:20px; border:1px solid var(--border); margin-bottom:15px; font-size:13px;">
                <p><strong>Khách hàng:</strong> ${order.customerName} (${phone})</p>
                <p><strong>Địa chỉ:</strong> ${order.deliveryAddress}</p>
                <p><strong>Thời gian gọi:</strong> ${order.time}</p>
                <p><strong>Món ăn đã đặt:</strong></p>
                <ul style="list-style:none; margin-bottom:10px;">${itemsListHTML}</ul>
                <p><strong>Trạng thái:</strong> <span style="color:var(--primary)">${order.status}</span></p>
                <div style="margin-top:15px; display:flex; gap:10px; align-items:center;">
                    ${controlButtonsHTML}
                </div>
            </div>
        `;
    }
}

function adminAcceptOrder(phone) {
    database.ref('orders/' + phone).update({ status: "Đang chế biến (Đầu bếp đang làm món)" });
    alert("Đã tiếp tiếp nhận đơn hàng thành công!");
}

function adminRejectOrder(phone) {
    database.ref('orders/' + phone).remove();
    alert("Đã từ chối và xóa đơn hàng này thành công!");
}

function adminChangeOrderStatus(phone, newStatus) {
    database.ref('orders/' + phone).update({ status: newStatus });
    alert("Đã cập nhật trạng thái đơn!");
}

function adminCompleteAndRemoveOrder(phone) {
    if (confirm("Xác nhận hoàn thành và xóa đơn hàng này khỏi hệ thống admin?")) {
        database.ref('orders/' + phone).update({ status: "Đã hoàn thành đơn ✔" });
        setTimeout(function(){
            database.ref('orders/' + phone).remove();
        }, 500);
        alert("Đơn hàng đã hoàn thành!");
    }
}

function adminCancelOrderDirectly(phone) {
    if (confirm("Bạn có chắc chắn muốn chủ động hủy đơn hàng có SĐT " + phone + " này không?")) {
        database.ref('orders/' + phone).remove();
        alert("Đã chủ động hủy và xóa đơn hàng của khách thành công!");
    }
}

function adminRenderUsers() {
    const container = document.getElementById("adminUsersContainer");
    if (!container) return;
    container.innerHTML = "";

    for (let i = 0; i < usersDatabase.length; i++) {
        const user = usersDatabase[i];
        if (!user) continue;
        
        const deleteButtonHTML = user.phone !== "123" 
            ? `<button class="admin-action-btn btn-delete" style="padding: 6px 12px; font-size: 10px;" onclick="adminDeleteUser('${user.phone}')">Xóa</button>` 
            : `<span style="font-size:11px; color:var(--primary); font-weight:bold;">ROOT</span>`;

        const displayAddress = user.address ? user.address : "Chưa cập nhật địa chỉ";

        container.innerHTML += `
            <div class="admin-user-item">
                <div class="user-info-text">
                    <p><strong>${user.name}</strong> (${user.role})</p>
                    <p style="font-size:11px;">SĐT: ${user.phone} • Đăng ký: ${user.joinTime}</p>
                    <p style="font-size:11px; color:var(--primary); margin-top:2px;">🏠 ĐC: ${displayAddress}</p>
                </div>
                <div>${deleteButtonHTML}</div>
            </div>
        `;
    }
}

function adminDeleteUser(phone) {
    if (confirm("Bạn có chắc chắn muốn xóa thành viên này không?")) {
        database.ref('users/' + phone).remove();
        alert("Đã xóa người dùng thành công!");
    }
}

function toggleCart() {
    document.getElementById("cartSidebar").classList.toggle("open");
    document.getElementById("backdropOverlay").classList.toggle("active");
}

function addToCart(id) {
    let found = false;
    for (let i = 0; i < cart.length; i++) {
        if (cart[i].id === id) {
            cart[i].quantity++;
            found = true;
            break;
        }
    }
    if (!found) {
        for (let i = 0; i < products.length; i++) {
            if (products[i] && products[i].id === id) {
                const p = products[i];
                cart.push({ id: p.id, name: p.name, price: p.price, quantity: 1 });
                break;
            }
        }
    }
    updateCart();
}

function addComboToCart(comboName, comboPrice) {
    let found = false;
    for (let i = 0; i < cart.length; i++) {
        if (cart[i].name === comboName) {
            cart[i].quantity++;
            found = true;
            break;
        }
    }
    if (!found) { cart.push({ id: Date.now(), name: comboName, price: comboPrice, quantity: 1 }); }
    alert("Đã thêm " + comboName + " vào giỏ hàng!");
    updateCart();
}

function updateCart() {
    const cartItems = document.getElementById("cartItems");
    const cartCount = document.getElementById("cartCount");
    const subtotalEl = document.getElementById("subtotal");
    const totalPriceEl = document.getElementById("totalPrice");
    
    if(!cartItems) return;
    cartItems.innerHTML = "";
    let totalItems = 0;
    let subtotal = 0;

    for (let i = 0; i < cart.length; i++) {
        const item = cart[i];
        totalItems += item.quantity;
        subtotal += item.price * item.quantity;
        
        cartItems.innerHTML += `
            <div class="cart-item animation-fade-in">
                <div>
                    <div><strong>${item.name}</strong></div>
                    <div>${item.price.toLocaleString()}đ x ${item.quantity}</div>
                </div>
                <button onclick="removeFromCart(${item.id})" style="background:none; border:none; color:#ee5253; cursor:pointer; font-weight:bold;">Xóa</button>
            </div>
        `;
    }

    if(cartCount) cartCount.textContent = totalItems;
    if(subtotalEl) subtotalEl.textContent = subtotal.toLocaleString();
    const finalTotal = subtotal > 0 ? (subtotal + shippingFee) : 0;
    if(totalPriceEl) totalPriceEl.textContent = finalTotal.toLocaleString();
}

function removeFromCart(id) {
    for (let i = 0; i < cart.length; i++) {
        if (cart[i].id === id) {
            cart[i].quantity--;
            if (cart[i].quantity === 0) { cart.splice(i, 1); }
            break;
        }
    }
    updateCart();
}

function goToCheckout() {
    if (globalShopStatus !== "open") {
        alert("Hiện tại Xì Sụp Quán đã đóng cửa nghỉ ngơi, bạn không thể tiến hành đặt đơn hàng ăn đêm!");
        return;
    }
    if (cart.length === 0) {
        alert("Giỏ hàng trống rỗng!");
        return;
    }
    if (!currentUser) {
        alert("Bạn cần đăng ký tài khoản và xác thực OTP trước khi đặt đơn!");
        toggleCart();
        switchPage("accountPage");
        return;
    }
    toggleCart();
    switchPage("checkoutPage");
    document.getElementById("orderName").value = currentUser.name;
    document.getElementById("orderPhone").value = currentUser.phone;
}

function placeOrder() {
    if (globalShopStatus !== "open") {
        alert("Hiện tại Xì Sụp Quán đã đóng cửa nghỉ ngơi, hệ thống từ chối nhận các đơn đặt hàng mới!");
        switchPage("homePage");
        return;
    }

    if (cart.length === 0) {
        alert("Giỏ hàng của bạn đang trống! Vui lòng quay lại Thực Đơn để chọn món.");
        switchPage("menuPage");
        return;
    }

    const address = document.getElementById("orderAddress").value.trim();
    if (!address) {
        alert("Vui lòng điền Địa chỉ giao hàng!");
        return;
    }

    alert("Đang kiểm tra xác thực địa chỉ trên bản đồ vệ tinh OpenStreetMap...");

    const url = "https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + encodeURIComponent(address + ", Hanoi, Vietnam");

    fetch(url)
        .then(response => response.json())
        .then(data => {
            if (data && data.length > 0) {
                const locationData = data[0];
                const displayName = locationData.display_name.toLowerCase();

                if (displayName.includes("hà nội") || displayName.includes("hanoi")) {
                    let orderItemsData = {};
                    for (let i = 0; i < cart.length; i++) {
                        orderItemsData[i] = cart[i];
                    }

                    database.ref('orders/' + currentUser.phone).set({
                        customerName: currentUser.name,
                        deliveryAddress: locationData.display_name,
                        status: "Chờ duyệt đơn... ⏳",
                        time: new Date().toLocaleTimeString(),
                        orderedItems: orderItemsData
                    });

                    database.ref('users/' + currentUser.phone).update({
                        address: locationData.display_name
                    });

                    alert("Địa chỉ hợp lệ tại Hà Nội! Đặt đơn hàng ăn đêm thành công.");
                    cart = [];
                    updateCart();

                    switchPage("trackPage");
                    document.getElementById("trackPhone").value = currentUser.phone;
                    trackOrder();
                } else {
                    alert("Địa chỉ này tồn tại nhưng KHÔNG thuộc khu vực Hà Nội! Quán chỉ giao trong nội/ngoại thành Hà Nội.");
                }
            } else {
                alert("Địa chỉ không tồn tại hoặc bản đồ không thể định vị được! Vui lòng kiểm tra lại số nhà, tên đường.");
            }
        })
        .catch(error => {
            console.error(error);
            let orderItemsData = {};
            for (let i = 0; i < cart.length; i++) {
                orderItemsData[i] = cart[i];
            }

            database.ref('orders/' + currentUser.phone).set({
                customerName: currentUser.name,
                deliveryAddress: address,
                status: "Chờ duyệt đơn... ⏳",
                time: new Date().toLocaleTimeString(),
                orderedItems: orderItemsData
            });

            database.ref('users/' + currentUser.phone).update({
                address: address
            });

            cart = [];
            updateCart();
            switchPage("trackPage");
            document.getElementById("trackPhone").value = currentUser.phone;
            trackOrder();
        });
}

function trackOrder() {
    const phone = document.getElementById("trackPhone").value;
    const resultBox = document.getElementById("trackResult");
    if(!resultBox) return;
    
    resultBox.style.display = "block";
    resultBox.classList.add("fade-in-element");
    
    database.ref('orders/' + phone).on('value', function(snapshot) {
        const order = snapshot.val();
        if (order) {
            let actionAreaHTML = "";
            
            if (order.status === "Chờ duyệt đơn... ⏳" || order.status === "Đang chế biến (Đầu bếp đang làm món)") {
                actionAreaHTML = `<button class="btn-cancel-order" onclick="userCancelOrder('${phone}')">Yêu Cầu Hủy Đơn Hàng</button>`;
            } else if (order.status === "Đã hoàn thành đơn ✔") {
                let selectOptionsHTML = "";
                for (let i = 0; i < products.length; i++) {
                    if (products[i]) {
                        selectOptionsHTML += `<option value="${products[i].id}">${products[i].name}</option>`;
                    }
                }
                actionAreaHTML = `
                    <div class="review-input-box scale-up-center">
                        <div style="font-size:12px; color:var(--primary); font-weight:bold; text-transform:uppercase; margin-bottom:10px;">🎉 Thưởng thức ngon miệng! Hãy để lại đánh giá của bạn:</div>
                        <select id="reviewProdId" style="padding:10px; width:100%; margin-bottom:10px; background:#000; color:#fff; border:1px solid var(--border);">
                            ${selectOptionsHTML}
                        </select>
                        <input type="text" id="reviewCommentContent" placeholder="Nhập cảm nhận của bạn về món ăn đêm..." style="margin:0; padding:12px;">
                        <button class="submit-order-btn" onclick="userSubmitProductReview()">Gửi Nhận Xét Đám Mây</button>
                    </div>
                `;
            } else if (order.status.includes("hủy") || order.status.includes("từ chối")) {
                actionAreaHTML = `<p style="color:#ee5253; font-weight:700; text-align:center; display:block;">Đơn hàng đã bị hủy hoặc từ chối, bạn không thể đánh giá món ăn.</p>`;
            }
            
            resultBox.innerHTML = `
                <p><strong>Khách hàng</strong> <span>${order.customerName}</span></p>
                <p><strong>Thời gian đặt</strong> <span>${order.time}</span></p>
                <p><strong>Địa chỉ nhận</strong> <span>${order.deliveryAddress}</span></p>
                <p style="color:var(--primary); font-weight:700; margin-top:10px;"><strong style="color:var(--primary)">Trạng thái</strong> <span>${order.status}</span></p>
                ${actionAreaHTML}
            `;
        } else {
            resultBox.innerHTML = `<p style="color:#ee5253; border:none; text-align:center; display:block;">Không tìm thấy đơn hàng nào hoặc đơn hàng đã xử lý xong.</p>`;
        }
    });
}

function userSubmitProductReview() {
    const prodId = document.getElementById("reviewProdId").value;
    const commentText = document.getElementById("reviewCommentContent").value.trim();

    if (!commentText) {
        alert("Vui lòng gõ nội dung nhận xét trước khi gửi!");
        return;
    }

    const reviewerName = currentUser ? currentUser.name : "Khách ẩn danh";

    database.ref('reviews/' + prodId).push().set({
        reviewer: reviewerName,
        comment: commentText,
        timestamp: Date.now()
    });

    alert("Cảm ơn bạn đã gửi đánh giá! Nhận xét đã được xuất bản lên Thực Đơn.");
    document.getElementById("reviewCommentContent").value = "";
}

function userCancelOrder(phone) {
    if (confirm("Bạn có chắc chắn muốn hủy đơn hàng ăn đêm này không?")) {
        database.ref('orders/' + phone).remove();
        alert("Đã hủy đơn hàng thành công!");
        document.getElementById("trackResult").innerHTML = `<p style="color:#10ac84; border:none; text-align:center; display:block;">Đơn hàng đã được hủy thành công!</p>`;
    }
}

function spinWheel() {
    const results = ["Voucher VUI68", "Giảm 20k đơn bất kỳ", "Chúc bạn ngon miệng!", "Chúc may mắn lần sau", "Freeship Đêm"];
    const randomIndex = Math.floor(Math.random() * results.length);
    document.getElementById("wheelResult").textContent = "Kết quả: " + results[randomIndex];
}

window.onload = function() {
    initFirebaseRealtime();
};