// ==UserScript==
// @name         Figma to Flutter Text Converter
// @namespace    http://tampermonkey.net/
// @version      1.0.0
// @description  一键将 Figma 文本属性复制为 Flutter Text 控件代码
// @author       You
// @match        https://www.figma.com/*
// @grant        none
// ==/UserScript==

(function() {
    'use strict';

    // 获取保存的按钮位置
    function getSavedButtonPosition() {
        try {
            const saved = localStorage.getItem('figma-flutter-button-position');
            if (saved) {
                const pos = JSON.parse(saved);
                return { top: pos.top || 100, right: pos.right || 20 };
            }
        } catch (e) {
            console.warn('读取按钮位置失败:', e);
        }
        return { top: 100, right: 20 };
    }

    // 保存按钮位置
    function saveButtonPosition(top, right) {
        try {
            localStorage.setItem('figma-flutter-button-position', JSON.stringify({ top, right }));
        } catch (e) {
            console.warn('保存按钮位置失败:', e);
        }
    }

    // 创建复制按钮
    function createCopyButton() {
        const button = document.createElement('button');
        button.textContent = '复制样式';
        
        // 获取保存的位置
        const savedPos = getSavedButtonPosition();
        
        button.style.cssText = `
            position: fixed;
            top: ${savedPos.top}px;
            right: ${savedPos.right}px;
            z-index: 10000;
            padding: 10px 20px;
            background: #18A0FB;
            color: white;
            border: none;
            border-radius: 6px;
            cursor: move;
            font-size: 14px;
            font-weight: 500;
            box-shadow: 0 2px 8px rgba(0,0,0,0.15);
            transition: box-shadow 0.2s, background 0.2s;
            user-select: none;
        `;
        
        // 拖拽相关变量
        let isDragging = false;
        let hasMoved = false;
        let currentX = 0;
        let currentY = 0;
        let initialX = 0;
        let initialY = 0;
        let xOffset = 0;
        let yOffset = 0;
        const DRAG_THRESHOLD = 5; // 移动超过5px才认为是拖拽
        
        // 鼠标按下事件 - 开始拖拽
        button.addEventListener('mousedown', (e) => {
            if (e.button !== 0) return; // 只处理左键
            
            initialX = e.clientX;
            initialY = e.clientY;
            hasMoved = false;
            
            const rect = button.getBoundingClientRect();
            xOffset = initialX - rect.left;
            yOffset = initialY - rect.top;
            
            isDragging = true;
            button.style.cursor = 'grabbing';
            button.style.transition = 'none';
            button.style.opacity = '0.9';
            
            e.preventDefault();
        });
        
        // 鼠标移动事件
        const handleMouseMove = (e) => {
            if (!isDragging) return;
            
            e.preventDefault();
            
            const deltaX = Math.abs(e.clientX - initialX);
            const deltaY = Math.abs(e.clientY - initialY);
            
            // 如果移动距离超过阈值，认为是拖拽
            if (deltaX > DRAG_THRESHOLD || deltaY > DRAG_THRESHOLD) {
                hasMoved = true;
            }
            
            if (hasMoved) {
                currentX = e.clientX - xOffset;
                currentY = e.clientY - yOffset;
                
                // 限制在视窗内
                const maxX = window.innerWidth - button.offsetWidth;
                const maxY = window.innerHeight - button.offsetHeight;
                
                currentX = Math.max(0, Math.min(currentX, maxX));
                currentY = Math.max(0, Math.min(currentY, maxY));
                
                // 计算 right 值
                const right = window.innerWidth - currentX - button.offsetWidth;
                
                button.style.top = currentY + 'px';
                button.style.right = right + 'px';
                button.style.left = 'auto';
                button.style.bottom = 'auto';
            }
        };
        
        document.addEventListener('mousemove', handleMouseMove);
        
        // 鼠标释放事件 - 结束拖拽
        const handleMouseUp = () => {
            if (isDragging) {
                isDragging = false;
                button.style.cursor = 'move';
                button.style.transition = 'box-shadow 0.2s, background 0.2s';
                button.style.opacity = '1';
                
                // 如果发生了拖拽，保存位置
                if (hasMoved) {
                    const rect = button.getBoundingClientRect();
                    const right = window.innerWidth - rect.right;
                    saveButtonPosition(rect.top, right);
                }
                
                // 重置状态
                hasMoved = false;
            }
        };
        
        document.addEventListener('mouseup', handleMouseUp);
        
        // 鼠标悬停效果
        button.addEventListener('mouseenter', () => {
            if (!isDragging) {
                button.style.background = '#1590E0';
                button.style.boxShadow = '0 4px 12px rgba(0,0,0,0.2)';
            }
        });
        
        button.addEventListener('mouseleave', () => {
            if (!isDragging) {
                button.style.background = '#18A0FB';
                button.style.boxShadow = '0 2px 8px rgba(0,0,0,0.15)';
            }
        });
        
        // 点击事件 - 复制代码
        button.addEventListener('click', async (e) => {
            // 如果发生了拖拽，不触发点击
            if (hasMoved) {
                e.stopPropagation();
                e.preventDefault();
                return;
            }
            
            console.log('========== Figma to Flutter 调试信息 ==========');
            console.log('开始提取文本属性...');
            
            const props = extractTextProperties();
            
            console.log('提取到的属性:', props);
            
            if (!props) {
                console.error('❌ 未能提取到任何属性');
                showNotification('请先选择一个文本元素', 'error');
                return;
            }
            
            if (!props.text) {
                console.warn('⚠️ 警告: 未找到文本内容');
            }
            
            console.log('生成的 Flutter 代码:');
            const flutterCode = generateFlutterCode();
            console.log(flutterCode);
            console.log('==========================================');
            
            if (flutterCode) {
                try {
                    await copyToClipboard(flutterCode);
                    showNotification('Flutter 代码已复制到剪贴板！');
                } catch (error) {
                    console.error('复制失败:', error);
                    showNotification('复制失败，请检查浏览器权限', 'error');
                }
            } else {
                showNotification('请先选择一个文本元素', 'error');
            }
        });
        
        return button;
    }

    // 显示通知
    function showNotification(message, type = 'success') {
        const notification = document.createElement('div');
        notification.textContent = message;
        notification.style.cssText = `
            position: fixed;
            top: 150px;
            right: 20px;
            z-index: 10001;
            padding: 12px 20px;
            background: ${type === 'error' ? '#FF3B30' : '#34C759'};
            color: white;
            border-radius: 6px;
            font-size: 14px;
            box-shadow: 0 4px 12px rgba(0,0,0,0.2);
            animation: slideIn 0.3s ease-out;
        `;
        
        // 添加动画样式
        if (!document.getElementById('notification-styles')) {
            const style = document.createElement('style');
            style.id = 'notification-styles';
            style.textContent = `
                @keyframes slideIn {
                    from {
                        transform: translateX(100%);
                        opacity: 0;
                    }
                    to {
                        transform: translateX(0);
                        opacity: 1;
                    }
                }
            `;
            document.head.appendChild(style);
        }
        
        document.body.appendChild(notification);
        
        setTimeout(() => {
            notification.style.animation = 'slideIn 0.3s ease-out reverse';
            setTimeout(() => notification.remove(), 300);
        }, 2000);
    }

    // 复制到剪贴板
    async function copyToClipboard(text) {
        try {
            // 优先使用现代的 Clipboard API
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(text);
                return;
            }
        } catch (err) {
            console.warn('Clipboard API 失败，使用备用方法:', err);
        }
        
        // 备用方法：使用传统的 execCommand
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        textarea.style.left = '-9999px';
        document.body.appendChild(textarea);
        textarea.focus();
        textarea.select();
        
        try {
            document.execCommand('copy');
        } catch (err) {
            console.error('复制失败:', err);
            showNotification('复制失败，请手动复制', 'error');
        } finally {
            document.body.removeChild(textarea);
        }
    }

    // 从 Figma 属性面板提取文本信息
    function extractTextProperties() {
        try {
            console.log('🔍 通过 Figma 内部数据结构获取...');
            // 通过 Figma 的内部数据结构获取
            if (window.figma && window.figma.currentPage && window.figma.currentPage.selection) {
                const selection = window.figma.currentPage.selection[0];
                if (selection && selection.type === 'TEXT') {
                    console.log('✅ 成功获取 Figma 内部数据');
                    return extractFromFigmaObject(selection);
                }
            }
            console.log('❌ 失败: 无法访问 Figma 内部数据结构或未选中文本元素');
            return null;
        } catch (error) {
            console.error('❌ 提取属性时出错:', error);
            console.error('错误堆栈:', error.stack);
            return null;
        }
    }

    // 从 Figma 对象提取（如果可以直接访问）
    function extractFromFigmaObject(node) {
        console.log('📦 Figma 节点数据:', {
            characters: node.characters,
            fontName: node.fontName,
            fontSize: node.fontSize,
            fontWeight: node.fontWeight,
            lineHeight: node.lineHeight,
            letterSpacing: node.letterSpacing,
            fills: node.fills,
            textCase: node.textCase
        });
        
        // 提取字重
        let fontWeight = '400';
        if (node.fontWeight) {
            // 如果直接有 fontWeight 属性，使用它
            fontWeight = String(node.fontWeight);
        } else if (node.fontName?.style) {
            // 从 style 推断
            const style = node.fontName.style.toLowerCase();
            if (style.includes('bold')) {
                fontWeight = '700';
            } else if (style.includes('medium')) {
                fontWeight = '500';
            } else if (style.includes('light')) {
                fontWeight = '300';
            } else if (style.includes('regular') || style.includes('normal')) {
                fontWeight = '400';
            }
        }
        
        // 提取行高
        let lineHeight = '';
        if (node.lineHeight) {
            if (typeof node.lineHeight === 'object' && node.lineHeight.value !== undefined) {
                lineHeight = String(node.lineHeight.value);
            } else if (typeof node.lineHeight === 'number') {
                lineHeight = String(node.lineHeight);
            }
        }
        
        // 提取字间距
        let letterSpacing = '';
        if (node.letterSpacing) {
            if (typeof node.letterSpacing === 'object' && node.letterSpacing.value !== undefined) {
                letterSpacing = String(node.letterSpacing.value);
            } else if (typeof node.letterSpacing === 'number') {
                letterSpacing = String(node.letterSpacing);
            }
        }
        
        // 提取颜色
        let color = '#000000';
        if (node.fills && node.fills.length > 0) {
            const fill = node.fills[0];
            if (fill.color) {
                color = rgbToHex(fill.color);
            }
        }
        
        const properties = {
            text: node.characters || '',
            fontFamily: node.fontName?.family || 'Roboto',
            fontSize: node.fontSize ? String(node.fontSize) : '14',
            fontWeight: fontWeight,
            lineHeight: lineHeight,
            letterSpacing: letterSpacing,
            color: color,
            textCase: node.textCase || ''
        };
        
        console.log('✅ 提取到的属性:', properties);
        return properties;
    }

    // RGB 转 Hex
    function rgbToHex(rgb) {
        const r = Math.round(rgb.r * 255).toString(16).padStart(2, '0');
        const g = Math.round(rgb.g * 255).toString(16).padStart(2, '0');
        const b = Math.round(rgb.b * 255).toString(16).padStart(2, '0');
        return `#${r}${g}${b}`.toUpperCase();
    }


    // 将 Figma 字重转换为 Flutter FontWeight
    function convertFontWeight(weight) {
        const weightMap = {
            '100': 'FontWeight.w100',
            '200': 'FontWeight.w200',
            '300': 'FontWeight.w300',
            '400': 'FontWeight.w400',
            '500': 'FontWeight.w500',
            '600': 'FontWeight.w600',
            '700': 'FontWeight.w700',
            '800': 'FontWeight.w800',
            '900': 'FontWeight.w900'
        };
        return weightMap[weight] || 'FontWeight.w400';
    }

    // 将文本大小写转换为 Flutter 样式
    function convertTextCase(text, textCase) {
        if (!textCase) return text;
        
        const caseMap = {
            'Uppercase': text.toUpperCase(),
            'Lowercase': text.toLowerCase(),
            'Title case': text.split(' ').map(word => 
                word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
            ).join(' '),
            'Capitalize': text.charAt(0).toUpperCase() + text.slice(1).toLowerCase()
        };
        
        return caseMap[textCase] || text;
    }

    // 生成 Flutter 代码
    function generateFlutterCode() {
        const props = extractTextProperties();
        
        if (!props || !props.text) {
            return null;
        }

        // 处理文本内容
        const processedText = convertTextCase(props.text, props.textCase);
        // 转义特殊字符
        const escapedText = processedText
            .replace(/\\/g, '\\\\')  // 转义反斜杠
            .replace(/'/g, "\\'")    // 转义单引号
            .replace(/"/g, '\\"')    // 转义双引号
            .replace(/\n/g, '\\n')   // 转义换行符
            .replace(/\r/g, '\\r')   // 转义回车符
            .replace(/\t/g, '\\t');  // 转义制表符
        
        // 如果包含单引号或换行符，使用双引号；否则使用单引号
        const textContent = (processedText.includes("'") || processedText.includes('\n')) 
            ? `"${escapedText}"` 
            : `'${escapedText}'`;

        // 构建 TextStyle
        const textStyleParts = [];
        
        if (props.fontFamily && props.fontFamily.trim() && props.fontFamily !== 'Roboto') {
            // 转义字体名称中的单引号
            const escapedFontFamily = props.fontFamily.replace(/'/g, "\\'");
            textStyleParts.push(`fontFamily: '${escapedFontFamily}'`);
        }
        
        if (props.fontSize) {
            textStyleParts.push(`fontSize: ${props.fontSize}`);
        }
        
        if (props.fontWeight) {
            textStyleParts.push(`fontWeight: ${convertFontWeight(props.fontWeight)}`);
        }
        
        if (props.lineHeight && props.fontSize) {
            const fontSize = parseFloat(props.fontSize);
            const lineHeight = parseFloat(props.lineHeight);
            if (fontSize > 0) {
                const lineHeightValue = lineHeight / fontSize;
                textStyleParts.push(`height: ${lineHeightValue.toFixed(2)}`);
            }
        }
        
        if (props.letterSpacing) {
            const letterSpacingValue = parseFloat(props.letterSpacing);
            if (!isNaN(letterSpacingValue)) {
                textStyleParts.push(`letterSpacing: ${letterSpacingValue.toFixed(2)}`);
            }
        }
        
        if (props.color && props.color !== '#000000') {
            // 确保颜色格式正确
            const hexColor = props.color.startsWith('#') 
                ? props.color.substring(1) 
                : props.color;
            textStyleParts.push(`color: Color(0xFF${hexColor})`);
        }

        // 构建完整代码
        let flutterCode = 'Text(\n';
        flutterCode += `  ${textContent},\n`;
        
        if (textStyleParts.length > 0) {
            flutterCode += '  style: TextStyle(\n';
            textStyleParts.forEach((part, index) => {
                flutterCode += `    ${part}`;
                if (index < textStyleParts.length - 1) {
                    flutterCode += ',';
                }
                flutterCode += '\n';
            });
            flutterCode += '  ),\n';
        }
        
        flutterCode += ')';

        return flutterCode;
    }

    // 初始化
    function init() {
        // 等待页面加载完成
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                setTimeout(() => {
                    const button = createCopyButton();
                    document.body.appendChild(button);
                }, 2000);
            });
        } else {
            setTimeout(() => {
                const button = createCopyButton();
                document.body.appendChild(button);
            }, 2000);
        }

        // 监听选择变化（通过观察 DOM 变化）
        const observer = new MutationObserver(() => {
            // 当 DOM 变化时，可以更新按钮状态或重新提取属性
        });

        observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    // 启动脚本
    init();
})();

