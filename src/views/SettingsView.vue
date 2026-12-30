<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useSettingsStore } from '@/stores/settings'
import { useMasterStore } from '@/stores/master'
import { useNotificationStore } from '@/stores/notification'
import { useTranslationStore } from '@/stores/translations'
import { Settings, Trash2, Database, Eye, Palette, RefreshCw, Languages, Mic, Bell, AlertTriangle, MonitorSmartphone, Send, Check } from 'lucide-vue-next'
import { themeOptions } from '@/utils/themes'
import { clearAllCache } from '@/utils/masterDB'
import PageHeader from '@/components/PageHeader.vue'

const settingsStore = useSettingsStore()
const masterStore = useMasterStore()
const notificationStore = useNotificationStore()
const translationStore = useTranslationStore()

onMounted(() => {
  notificationStore.initialize()
})

const ALL_PUSH_TOPICS = ['music', 'vlive', 'apd']

async function togglePush(event: Event) {
  const isChecked = (event.target as HTMLInputElement).checked
  try {
    if (isChecked) {
      const topics = notificationStore.subscribedTopics.length
        ? notificationStore.subscribedTopics
        : [...ALL_PUSH_TOPICS]
      await notificationStore.subscribe(topics)
    } else {
      await notificationStore.unsubscribe()
    }
  } catch(e: any) {
    const msg = e instanceof Error ? e.message : String(e)
    if (msg.includes('Registration failed') || msg.includes('push service') || msg.includes('订阅失败')) {
      alert('通知设置失败：无法连接推送服务。\n\n安卓设备依赖谷歌 FCM 服务，国内网络通常无法连接。\n建议开启代理后重试，或使用 iOS / 桌面端设备接收推送。')
    } else {
      alert('通知设置失败: ' + msg)
    }
    ;(event.target as HTMLInputElement).checked = false
  }
}

async function testPush() {
  try {
    await notificationStore.testNotification()
    alert('测试推送已发送！请检查设备横幅。')
  } catch (e) {
    alert('测试推送发送失败: ' + (e instanceof Error ? e.message : String(e)))
  }
}

function isTopicSubscribed(topic: string) {
  return notificationStore.subscribedTopics.includes(topic)
}

async function toggleTopic(topic: string) {
  try {
    await notificationStore.toggleSubscription(topic)
  } catch (e) {
    alert('订阅切换失败: ' + (e instanceof Error ? e.message : String(e)))
  }
}

const isClearing = ref(false)
const isClearingTranslation = ref(false)

const translationModeOptions = [
  { value: 'both', label: '日文 + 中文' },
  { value: 'zh-first', label: '中文优先' },
  { value: 'off', label: '仅日文' },
] as const

const vocalOptions = [
  { value: 'sekai', label: 'Sekai 版' },
  { value: 'virtual_singer', label: 'Virtual Singer 版' },
]

const assetsSourceOptions = [
  { value: 'cn', label: '国内源' },
  { value: 'global', label: '海外源' },
] as const

async function handleClearCache() {
  if (!confirm('确定要清空本地缓存吗？这将删除所有已缓存的数据，下次访问时需要重新下载。')) {
    return
  }
  
  isClearing.value = true
  try {
    await clearAllCache()
    // 清除 sessionStorage
    sessionStorage.clear()
    // 重新初始化
    await masterStore.refresh()
    alert('缓存已清空！')
  } catch (e) {
    alert('清空缓存失败：' + (e instanceof Error ? e.message : '未知错误'))
  } finally {
    isClearing.value = false
  }
}

function onSpoilerToggle(event: Event) {
  const input = event.target as HTMLInputElement
  void settingsStore.setSpoilers(input.checked)
  // 需要先登录、同意规则时保持关闭，之后由设置驱动
  input.checked = settingsStore.showSpoilers
}

async function handleClearTranslationCache() {
  isClearingTranslation.value = true
  try {
    await translationStore.clear()
    alert('译文缓存已清空，打开页面时会重新下载。')
  } catch (e) {
    alert('刷新翻译失败：' + (e instanceof Error ? e.message : '未知错误'))
  } finally {
    isClearingTranslation.value = false
  }
}
</script>

<template>
  <div class="max-w-2xl mx-auto">
    <PageHeader title="设置" class="mb-6"><template #icon><Settings /></template></PageHeader>

    <div class="space-y-6">
      <!-- 显示设置 -->
      <div class="card bg-base-100">
        <div class="card-body">
          <h2 class="card-title text-lg mb-4">
            <Eye class="w-5 h-5" />
            显示设置
          </h2>
          
          <!-- 剧透开关 -->
          <div class="flex items-start gap-4">
            <label class="label cursor-pointer justify-start gap-4 whitespace-normal flex-1 p-0">
              <!-- 开启前需要登录并同意剧透规则，开关状态始终跟随设置 -->
              <input
                :checked="settingsStore.showSpoilers"
                type="checkbox"
                class="toggle toggle-primary shrink-0"
                :disabled="settingsStore.spoilerChecking"
                @change="onSpoilerToggle"
              />
              <div>
                <span class="font-medium text-base-content">显示未来内容</span>
                <p class="text-sm text-base-content/60">开启后直接显示尚未发布的歌曲、卡片、活动与日程；需要登录 UniPJSK 账号并绑定 QQ，再同意剧透规则</p>
              </div>
            </label>
            <button type="button" class="btn btn-link btn-xs shrink-0 px-0" @click="settingsStore.openSpoilerRules()">查看规则</button>
          </div>
        </div>
      </div>

      <!-- 中文译名 -->
      <div class="card bg-base-100">
        <div class="card-body">
          <h2 class="card-title text-lg mb-4">
            <Languages class="w-5 h-5" />
            中文译名
          </h2>

          <p class="font-medium text-sm mb-2">卡牌、活动、歌曲等名称与说明</p>
          <div class="flex flex-wrap gap-2">
            <button
              v-for="option in translationModeOptions"
              :key="option.value"
              class="btn btn-sm"
              :class="settingsStore.translationMode === option.value ? 'btn-primary' : 'btn-ghost'"
              @click="settingsStore.translationMode = option.value"
            >
              {{ option.label }}
            </button>
          </div>
          <p class="text-xs text-base-content/50 mt-2">
            优先使用国服官方译名，其次是人工翻译；标有 <span class="font-semibold">AI</span> 的为机器翻译，仅供参考。没有译文时显示日文原文。
          </p>

          <label class="label cursor-pointer justify-start gap-4 whitespace-normal mt-3">
            <input v-model="settingsStore.hideAiTranslation" type="checkbox" class="toggle toggle-primary shrink-0" />
            <div>
              <span class="font-medium text-base-content">仅关闭 AI 译文</span>
              <p class="text-sm text-base-content/60">只显示官方和人工译文；只有机器翻译的名称、说明和剧情改为显示日文</p>
            </div>
          </label>

          <label class="label cursor-pointer justify-start gap-4 whitespace-normal mt-4">
            <input v-model="settingsStore.storyTranslation" type="checkbox" class="toggle toggle-primary shrink-0" />
            <div>
              <span class="font-medium text-base-content">剧情中文字幕</span>
              <p class="text-sm text-base-content/60">在剧情阅读器的台词、人名和地点下方显示中文，阅读器内也可以切换</p>
            </div>
          </label>

          <div class="divider my-2"></div>
          <p class="text-sm text-base-content/60 mb-3">
            译文按需下载并缓存在当前设备，内容更新后会自动替换。显示异常时可清空译文缓存。
          </p>
          <button
            class="btn btn-sm w-fit"
            :disabled="isClearingTranslation"
            @click="handleClearTranslationCache"
          >
            <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': isClearingTranslation }" />
            {{ isClearingTranslation ? '清空中...' : '清空译文缓存' }}
          </button>
        </div>
      </div>

      <!-- 主题设置 -->
      <div class="card bg-base-100">
        <div class="card-body">
          <h2 class="card-title text-lg mb-4">
            <Palette class="w-5 h-5" />
            主题设置
          </h2>
          
          <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <button
              v-for="theme in themeOptions"
              :key="theme.value"
              type="button"
              class="theme-option"
              :class="{ 'is-active': settingsStore.theme === theme.value }"
              :aria-pressed="settingsStore.theme === theme.value"
              @click="settingsStore.setTheme(theme.value)"
            >
              <!-- 预览直接套用对应主题的颜色变量，主题改了这里也跟着变 -->
              <span class="theme-option__preview" aria-hidden="true">
                <span v-for="name in theme.preview" :key="name" :data-theme="name" class="theme-option__half">
                  <span class="theme-option__panel">
                    <i class="bg-primary"></i>
                    <i class="bg-base-content/30"></i>
                    <i class="bg-secondary"></i>
                  </span>
                </span>
              </span>
              <span class="flex items-center justify-between gap-2">
                <span class="text-sm font-semibold">{{ theme.label }}</span>
                <Check v-if="settingsStore.theme === theme.value" class="h-4 w-4 text-primary" />
              </span>
              <span class="text-xs text-base-content/55">{{ theme.description }}</span>
            </button>
          </div>
        </div>
      </div>

      <!-- 音频设置 -->
      <div class="card bg-base-100">
        <div class="card-body">
          <h2 class="card-title text-lg mb-4">
            <Mic class="w-5 h-5" />
            默认 Vocal 版本
          </h2>
          
          <div class="flex flex-col gap-2">
            <div class="flex gap-2">
              <button 
                v-for="option in vocalOptions"
                :key="option.value"
                class="btn btn-sm"
                :class="settingsStore.defaultVocal === option.value ? 'btn-primary' : 'btn-ghost'"
                @click="settingsStore.setDefaultVocal(option.value)"
              >
                {{ option.label }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 资源源站：未开放国内源时没有可选项 -->
      <div v-if="settingsStore.cnAssetsAllowed" class="card bg-base-100">
        <div class="card-body">
          <h2 class="card-title text-lg mb-4">
            <Database class="w-5 h-5" />
            资源源站
          </h2>

          <div class="flex flex-wrap gap-2">
            <button
              v-for="option in assetsSourceOptions"
              :key="option.value"
              class="btn btn-sm"
              :class="settingsStore.assetsSource === option.value ? 'btn-primary' : 'btn-ghost'"
              @click="settingsStore.setAssetsSource(option.value)"
            >
              {{ option.label }}
            </button>
          </div>
          <div class="mb-2"></div>
          <p class="text-xs text-base-content/50">
            国内源：适合大陆地区访问 ｜ 海外源：Cloudflare CDN，适合海外地区访问。图片和歌曲、卡面等数据都从这里下载；数据连不上时会自动换到另一个源。
          </p>
        </div>
      </div>

      <!-- 推送通知设置 -->
      <div v-if="notificationStore.isSupported || notificationStore.isIOS" class="card bg-base-100 border-2 border-primary/20">
        <div class="card-body">
          <h2 class="card-title text-lg mb-2 flex items-center gap-2 text-primary">
            <Bell class="w-5 h-5" />
            推送通知 (Beta)
          </h2>

          <!-- iOS 非 PWA 模式：引导添加到桌面 -->
          <div v-if="!notificationStore.isSupported && notificationStore.isIOS" class="alert shadow-sm py-3">
            <MonitorSmartphone class="w-5 h-5 shrink-0 text-info" />
            <div>
              <h3 class="font-bold text-sm">iOS 推送需要添加到主屏幕</h3>
              <div class="text-xs mt-1">
                iOS Safari 浏览器不支持直接推送通知。请点击底部
                <strong>"共享"</strong> 按钮 -> <strong>"添加到主屏幕"</strong>，
                然后从桌面图标打开本网站，即可在此处开启推送通知。
              </div>
            </div>
          </div>

          <!-- 正常支持推送的环境 -->
          <template v-if="notificationStore.isSupported">
            <label class="label cursor-pointer justify-start gap-4 p-0 mb-4 whitespace-normal">
              <input 
                type="checkbox" 
                class="toggle toggle-primary shrink-0"
                :checked="notificationStore.isSubscribed"
                :disabled="notificationStore.isLoading"
                @change="togglePush"
              />
              <div>
                <span class="font-medium text-base text-base-content">开启网页推送</span>
                <p class="text-sm text-base-content/60">接收新歌、活动和虚拟 Live 提醒</p>
              </div>
            </label>

            <!-- 安卓警告 (不再依赖 isChina，对所有安卓显示) -->
            <div v-if="notificationStore.isAndroid" class="alert alert-warning shadow-sm py-2 mb-4">
              <AlertTriangle class="w-5 h-5 shrink-0" />
              <div>
                <h3 class="font-bold text-sm">重要：Android 限制</h3>
                <div class="text-xs">
                  国内通常无法连接 FCM 服务，可能导致您<strong>无法收到推送，或甚至无法开启推送开关</strong>。请通过下方的“发送测试”验证。
                </div>
              </div>
            </div>

            <!-- iOS未添加到桌面警告 (提升到外层) -->
            <div v-if="notificationStore.isIOS && !notificationStore.isStandalone" class="alert shadow-sm py-2 mb-4">
              <MonitorSmartphone class="w-5 h-5 shrink-0 text-info" />
              <div>
                <h3 class="font-bold text-sm">iOS 用户指南</h3>
                <div class="text-xs">
                  由于 iOS 限制，如果您希望在后台稳定接收推送，请点击 Safari 底部<strong>“共享”</strong> -> <strong>“添加到主屏幕”</strong>，然后从桌面打开本网站再进行订阅测试。
                </div>
              </div>
            </div>

            <div v-if="notificationStore.isSubscribed" class="bg-base-200 rounded-lg p-4 space-y-4">
              <div>
                <p class="font-medium text-sm mb-3 opacity-80">推送内容：</p>
                <div class="flex flex-col gap-2">
                  <label class="label cursor-pointer justify-start gap-3 py-1">
                    <input
                      type="checkbox" class="checkbox checkbox-sm checkbox-primary"
                      :checked="isTopicSubscribed('music')"
                      @change="toggleTopic('music')"
                    />
                    <span class="text-base-content">新歌曲上线提醒</span>
                  </label>
                  <label class="label cursor-pointer justify-start gap-3 py-1">
                    <input
                      type="checkbox" class="checkbox checkbox-sm checkbox-primary"
                      :checked="isTopicSubscribed('vlive')"
                      @change="toggleTopic('vlive')"
                    />
                    <span class="text-base-content">虚拟 Live 提醒</span>
                  </label>
                  <label class="label cursor-pointer justify-start gap-3 py-1">
                    <input
                      type="checkbox" class="checkbox checkbox-sm checkbox-primary"
                      :checked="isTopicSubscribed('apd')"
                      @change="toggleTopic('apd')"
                    />
                    <span class="text-base-content">新 APPEND 谱面提醒</span>
                  </label>
                </div>
              </div>

              <!-- (Warnings moved out) -->

              <button class="btn btn-sm btn-outline btn-primary w-full mt-2" @click="testPush">
                <Send class="w-4 h-4" />
                发送测试推送
              </button>
            </div>
          </template>
        </div>
      </div>

      <!-- 缓存管理 -->
      <div class="card bg-base-100">
        <div class="card-body">
          <h2 class="card-title text-lg mb-4">
            <Database class="w-5 h-5" />
            缓存管理
          </h2>
          
          <p class="text-sm text-base-content/60 mb-4">
            游戏资料会缓存在当前设备上，加快后续访问速度。如遇到数据显示异常，可尝试清空缓存。
          </p>
          
          <button 
            class="btn btn-error btn-outline"
            :disabled="isClearing"
            @click="handleClearCache"
          >
            <RefreshCw v-if="isClearing" class="w-4 h-4 animate-spin" />
            <Trash2 v-else class="w-4 h-4" />
            {{ isClearing ? '清空中...' : '清空资料缓存' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.theme-option {
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: 0.5rem;
  border: 1px solid var(--color-base-300);
  border-radius: var(--radius-box);
  text-align: left;
  transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.theme-option:hover {
  border-color: color-mix(in oklab, var(--color-primary) 50%, var(--color-base-300));
}

.theme-option.is-active {
  border-color: var(--color-primary);
  box-shadow: 0 0 0 1px var(--color-primary);
}

.theme-option__preview {
  display: flex;
  height: 3.75rem;
  border: 1px solid color-mix(in oklab, var(--color-base-content) 12%, transparent);
  border-radius: calc(var(--radius-box) - 0.375rem);
  overflow: hidden;
}

/* 每一半都带 data-theme，里面的颜色类取的是那个主题的值 */
.theme-option__half {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: center;
  padding: 0.5rem;
  background-color: var(--color-base-200);
  /* daisyUI 会给带 data-theme 的元素铺一层底色渐变，去掉后才是页面底色 */
  background-image: none;
}

.theme-option__panel {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  width: 100%;
  max-width: 5rem;
  padding: 0.375rem;
  border: 1px solid var(--color-base-300);
  border-radius: var(--radius-selector);
  background-color: var(--color-base-100);
}

.theme-option__panel i {
  display: block;
  height: 0.25rem;
  border-radius: 999px;
}

.theme-option__panel i:nth-child(1) { width: 70%; }
.theme-option__panel i:nth-child(2) { width: 100%; }
.theme-option__panel i:nth-child(3) { width: 45%; }
</style>
