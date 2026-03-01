// --- 新增状态变量 ---
let scale = 1; // 缩放比例
let isDragging = false;
let startX, startY; // 记录鼠标点击时的起始位置
let translateX = 0, translateY = 0; // 记录图片当前的位移量
const SCALE_STEP = 0.1; // 缩放步长

// 获取DOM元素
const uploadBtn = document.getElementById('uploadBtn');
const fileInput = document.getElementById('fileInput');
const thumbnailList = document.getElementById('thumbnailList');
const mainView = document.getElementById('mainView');
const infoPanel = document.getElementById('infoPanel');

// 上传按钮点击事件：触发文件选择框
uploadBtn.addEventListener('click', () => {
    fileInput.click();
});

// --- 1. 实现 W/S 键切换图片 ---
window.addEventListener('keydown', (e) => {
    const items = Array.from(document.querySelectorAll('.thumbnail-item'));
    if (items.length === 0) return;

    const currentIndex = items.findIndex(item => item.classList.contains('active'));
    let nextIndex;

    if (e.key.toLowerCase() === 'w') { // 上一张
        nextIndex = (currentIndex - 1 + items.length) % items.length;
    } else if (e.key.toLowerCase() === 's') { // 下一张
        nextIndex = (currentIndex + 1) % items.length;
    } else {
        return;
    }

    items[nextIndex].click();
    // 确保选中的缩略图可见
    items[nextIndex].scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});

// --- 2. 实现滚轮缩放 ---
// 利用事件委托监听 mainView 的滚轮事件
mainView.addEventListener('wheel', (e) => {
    const img = document.getElementById('mainImage');
    if (!img) return;
    e.preventDefault();

    const SCALE_STEP = 0.1;
    if (e.deltaY < 0) {
        scale += SCALE_STEP;
    } else {
        scale = Math.max(0.1, scale - SCALE_STEP);
    }

    // 缩小回原状或更小时，重置位移量
    if (scale <= 1) {
        translateX = 0;
        translateY = 0;
    }
    
    updateImageTransform();
}, { passive: false });

// --- 4. 实现图片拖拽查看功能 ---
mainView.addEventListener('mousedown', (e) => {
    if (scale <= 1) return; // 只有放大后才允许拖拽
    
    isDragging = true;
    // 计算当前鼠标位置与图片位移的差值，作为起始偏移
    startX = e.clientX - translateX;
    startY = e.clientY - translateY;
    
    updateImageTransform();
});

window.addEventListener('mousemove', (e) => {
    if (!isDragging) return;

    // 更新位移量
    translateX = e.clientX - startX;
    translateY = e.clientY - startY;

    updateImageTransform();
});

window.addEventListener('mouseup', () => {
    isDragging = false;
    updateImageTransform();
});

// 修改：在切换图片时重置缩放比例
const originalUpdateImageInfo = updateImageInfo;
updateImageInfo = function(item) {
    scale = 1; // 重置缩放
    originalUpdateImageInfo(item);
    
    // 给图片添加平滑过渡动画
    const img = document.getElementById('mainImage');
    if(img) img.style.transition = "transform 0.1s ease-out";
};

// 实现“另存为”下载到本地
function saveAsLocal() {
    const activeItem = document.querySelector('.thumbnail-item.active');
    if (!activeItem) return;

    const imgUrl = activeItem.getAttribute('data-img');
    const currentName = activeItem.getAttribute('data-name');
    
    // 弹出输入框询问新文件名（预设为当前名）
    const newName = prompt("另存为本地文件，请输入文件名:", currentName);
    
    if (newName && newName.trim() !== "") {
        const link = document.createElement('a');
        link.href = imgUrl;
        link.download = newName; // 关键：指定下载的文件名
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
}

// --- 3. 实现重命名功能 ---
function renameImage() {
    const activeItem = document.querySelector('.thumbnail-item.active');
    if (!activeItem) return;

    const oldName = activeItem.getAttribute('data-name');
    const newName = prompt("请输入新的文件名:", oldName);

    if (newName && newName.trim() !== "" && newName !== oldName) {
        // 更新 DOM 数据属性
        activeItem.setAttribute('data-name', newName);
        activeItem.querySelector('img').alt = newName;
        
        // 重新刷新右侧面板显示
        updateImageInfo(activeItem);
    }
}

// 处理文件上传
fileInput.addEventListener('change', (e) => {
    const files = e.target.files;
    if (!files.length) return;

    // 移除初始空状态提示（如果存在）
    if (thumbnailList.querySelector('.empty-tip')) {
        thumbnailList.removeChild(thumbnailList.querySelector('.empty-tip'));
    }

    // 遍历上传的文件
    for (const file of files) {
        if (!file.type.startsWith('image/')) continue; // 只处理图片文件

        // 创建图片对象，获取分辨率等信息
        const img = new Image();
        const reader = new FileReader();
        
        reader.onload = (event) => {
            img.src = event.target.result;
            
            img.onload = () => {
                // 计算图片比例
                const width = img.width;
                const height = img.height;
                const gcd = (a, b) => b === 0 ? a : gcd(b, a % b);
                const ratioGcd = gcd(width, height);
                const ratio = `${width/ratioGcd}:${height/ratioGcd}`;

                // 获取文件信息
                const fileName = file.name;
                const fileType = fileName.split('.').pop()?.toUpperCase() || '未知';
                const resolution = `${width}×${height}`;

                // 创建新的缩略图项
                const newThumbnail = document.createElement('div');
                newThumbnail.className = 'thumbnail-item';
                newThumbnail.setAttribute('data-img', img.src);
                newThumbnail.setAttribute('data-name', fileName);
                newThumbnail.setAttribute('data-type', fileType);
                newThumbnail.setAttribute('data-resolution', resolution);
                newThumbnail.setAttribute('data-ratio', ratio);
                
                newThumbnail.innerHTML = `<img src="${img.src}" alt="${fileName}">`;
                
                // 添加到缩略图列表
                thumbnailList.appendChild(newThumbnail);
                
                // 为新缩略图绑定点击事件
                bindThumbnailClick(newThumbnail);

                // 自动选中第一个上传的图片
                if (files[0] === file) {
                    // 移除所有已选中的状态
                    document.querySelectorAll('.thumbnail-item').forEach(thumb => {
                        thumb.classList.remove('active');
                    });
                    newThumbnail.classList.add('active');
                    // 更新大图和信息
                    updateImageInfo(newThumbnail);
                }
            };
        };
        
        reader.readAsDataURL(file);
    }

    // 清空文件选择框，以便重新选择同一文件
    fileInput.value = '';
});

// --- 修改：更新大图显示的逻辑 ---
// 抽离一个统一的更新变换函数，方便缩放和拖拽同时调用
function updateImageTransform() {
    const img = document.getElementById('mainImage');
    if (img) {
        // 注意：先位移再缩放，或者先缩放再位移，视觉效果会有差异
        // 这里采用 translate(x, y) scale(s) 的组合
        img.style.transform = `translate(${translateX}px, ${translateY}px) scale(${scale})`;
        
        // 根据缩放比例改变鼠标手势
        img.style.cursor = scale > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default';
    }
}

// 绑定缩略图点击事件的通用函数
function bindThumbnailClick(item) {
    item.addEventListener('click', () => {
        // 移除所有选中状态
        document.querySelectorAll('.thumbnail-item').forEach(thumb => {
            thumb.classList.remove('active');
        });
        // 为当前点击的缩略图添加选中状态
        item.classList.add('active');
        // 更新大图和信息
        updateImageInfo(item);
    });
}

// 更新大图和信息面板的通用函数
function updateImageInfo(item) {
    scale = 1; // 每次切换重置缩放
    translateX = 0;
    translateY = 0;
    isDragging = false;

    const imgSrc = item.getAttribute('data-img');
    const imgName = item.getAttribute('data-name');
    const imgType = item.getAttribute('data-type');
    const imgResolution = item.getAttribute('data-resolution');
    const imgRatio = item.getAttribute('data-ratio');

    mainView.innerHTML = `
        <div class="main-image-container">
            <img src="${imgSrc}" alt="${imgName}" class="main-image" id="mainImage" style="transform: translate(0px, 0px) scale(1); will-change: transform;">
        </div>
    `;

    infoPanel.innerHTML = `
        <div class="info-title">图片信息</div>
        <div class="info-item">
            <div class="info-label">文件名称</div>
            <div class="info-value" style="display: flex; align-items: center; justify-content: space-between;">
                <span style="word-break: break-all;">${imgName}</span>
            </div>
        </div>
        <div class="info-item">
            <div class="info-label">文件类型</div>
            <div class="info-value">${imgType}</div>
        </div>
        <div class="info-item">
            <div class="info-label">分辨率</div>
            <div class="info-value">${imgResolution}</div>
        </div>
        <div class="info-item">
            <div class="info-label">宽高比</div>
            <div class="info-value">${imgRatio}</div>
        </div>
    `;
}