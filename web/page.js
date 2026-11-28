(() => {
  const runtime = window.OneKVMPluginUI.v1
  const { computed, defineComponent, h, onBeforeUnmount, onMounted, ref } = runtime.vue
  const { NAlert, NButton, NCard, NInput, NSelect, NSpace, NSpin, NSwitch, NTabPane, NTabs, NTag, useMessage } = runtime.naive
  const labels = runtime.i18n.createMessages({
    'zh-TW': { title: 'rathole', description: '連到自建 rathole，轉發本機服務。', status: '連線狀態', stopped: '服務未執行', ready: '已設定，等待連線', missing: '尚未填寫伺服器或權杖', none: '未設定', server: '伺服器', transport: '傳輸', services: '服務', empty: '尚未新增服務。', add: '新增', remove: '移除', name: '名稱', type: '類型', localAddr: '本機位址', settings: '連線設定', enabled: '啟用 rathole 用戶端', remoteAddr: '伺服器位址', remoteHint: '例如 rathole.example.com:2333', token: '預設權杖', save: '儲存設定', saved: 'rathole 設定已儲存。', refresh: '重新整理', formTab: '設定', fileTab: '設定檔', fileHint: '儲存後將使用這份設定檔連線；在設定頁儲存後會切回表單設定。', fileActive: '正在使用這份檔案。', useForm: '改用表單產生', fileSaved: '設定檔已儲存。', fileName: 'client.toml' },
    zh: { title: 'rathole', description: '连到自建 rathole，转发本机服务。', status: '连接状态', stopped: '服务未运行', ready: '已配置，等待连接', missing: '尚未填写服务器或令牌', none: '未设置', server: '服务端', transport: '传输', services: '服务', empty: '尚未添加服务。', add: '添加', remove: '移除', name: '名称', type: '类型', localAddr: '本机地址', settings: '连接设置', enabled: '启用 rathole 客户端', remoteAddr: '服务端地址', remoteHint: '例如 rathole.example.com:2333', token: '默认令牌', save: '保存设置', saved: 'rathole 设置已保存。', refresh: '刷新', formTab: '设置', fileTab: '配置文件', fileHint: '保存后将使用这份配置文件连接；在设置页保存后会切回表单配置。', fileActive: '正在使用这份文件。', useForm: '改用表单生成', fileSaved: '配置文件已保存。', fileName: 'client.toml' },
    en: { title: 'rathole', description: 'Connect to a self-hosted rathole server and forward local services.', status: 'Connection status', stopped: 'Service is stopped', ready: 'Configured, waiting to connect', missing: 'Server or token is missing', none: 'Not set', server: 'Server', transport: 'Transport', services: 'Services', empty: 'No services have been added.', add: 'Add', remove: 'Remove', name: 'Name', type: 'Type', localAddr: 'Local address', settings: 'Connection settings', enabled: 'Enable rathole client', remoteAddr: 'Server address', remoteHint: 'For example rathole.example.com:2333', token: 'Default token', save: 'Save settings', saved: 'rathole settings saved.', refresh: 'Refresh', formTab: 'Settings', fileTab: 'Config file', fileHint: 'After you save, the connection uses this file. Saving the settings tab switches back to the form configuration.', fileActive: 'rathole is using this file.', useForm: 'Use generated file', fileSaved: 'Config file saved.', fileName: 'client.toml' },
  })
  const namePattern = /^[A-Za-z0-9][A-Za-z0-9_-]{0,31}$/
  const typeOptions = ['tcp', 'udp'].map((value) => ({ label: value, value }))
  const transportOptions = ['tcp'].map((value) => ({ label: value, value }))

  function parseServices(settings) {
    try {
      const parsed = JSON.parse(typeof settings.services_json === 'string' ? settings.services_json : '[]')
      if (!Array.isArray(parsed)) return []
      return parsed.slice(0, 16).map((item, index) => ({
        name: String(item?.name || `onekvm-${index + 1}`),
        type: item?.type === 'udp' ? 'udp' : 'tcp',
        local_addr: String(item?.local_addr || '127.0.0.1:443'),
      }))
    } catch (_) { return [] }
  }

  const Page = defineComponent({
    name: 'RatholePage',
    props: { host: { type: Object, required: true } },
    setup(props) {
      const initial = props.host.extension.value.settings
      const serviceEnabled = ref(initial.service_enabled !== false)
      const remoteAddr = ref(String(initial.remote_addr || ''))
      const token = ref(String(initial.token || ''))
      const transport = ref(String(initial.transport || 'tcp'))
      const services = ref(parseServices(initial))
      const useCustom = ref(initial.use_custom_config === true)
      const configText = ref(String(initial.custom_config || ''))
      const configSaved = ref(configText.value)
      const useCustomSaved = ref(useCustom.value)
      const tab = ref('form')
      const saveMode = ref('form')
      const status = ref({ ready: false, remoteAddr: '', transport: 'tcp', serviceCount: 0 })
      const loading = ref(false)
      const busy = ref('')
      const error = ref('')
      const saved = ref('')
      const message = useMessage()
      let timer = null

      const snapshot = () => JSON.stringify([serviceEnabled.value, remoteAddr.value, token.value, transport.value, services.value, useCustom.value])
      saved.value = snapshot()
      const formDirty = computed(() => snapshot() !== saved.value)
      const fileDirty = computed(() => configText.value !== configSaved.value || useCustom.value !== useCustomSaved.value)
      const dirty = computed(() => saveMode.value === 'file' ? fileDirty.value : formDirty.value)
      const formValid = computed(() => remoteAddr.value.length <= 253 && token.value.length <= 4096 &&
        transport.value === 'tcp' &&
        services.value.length <= 16 && services.value.every((service) => namePattern.test(service.name) && service.local_addr.length > 0 && service.local_addr.length <= 253))
      const fileValid = computed(() => configText.value.length <= 4096 && configText.value.trim().length > 0)
      const valid = computed(() => saveMode.value === 'file' ? fileValid.value : formValid.value)

      const unregister = props.host.registerSettings({
        dirty, valid, showHostActions: false,
        collect: () => ({ service_enabled: serviceEnabled.value, remote_addr: remoteAddr.value, token: token.value, transport: transport.value, services_json: JSON.stringify(services.value), use_custom_config: saveMode.value === 'file', custom_config: configText.value }),
        reset: (settings) => {
          serviceEnabled.value = settings.service_enabled !== false
          remoteAddr.value = String(settings.remote_addr || '')
          token.value = String(settings.token || '')
          transport.value = String(settings.transport || 'tcp')
          services.value = parseServices(settings)
          useCustom.value = settings.use_custom_config === true
          configText.value = String(settings.custom_config || configText.value || '')
          configSaved.value = configText.value
          useCustomSaved.value = useCustom.value
          saved.value = snapshot()
        },
      })

      async function refresh(showSpinner = false) {
        if (loading.value) return
        loading.value = true
        if (showSpinner) busy.value = 'refresh'
        try {
          const next = await props.host.invoke('status')
          status.value = next && typeof next === 'object' && next.response ? next.response : (next || status.value)
          error.value = ''
        } catch (reason) {
          error.value = reason instanceof Error ? reason.message : String(reason)
        } finally {
          loading.value = false
          if (busy.value === 'refresh') busy.value = ''
        }
      }

      async function loadConfig() {
        if (fileDirty.value) return
        try {
          const next = await props.host.invoke('config')
          const body = next && typeof next === 'object' && next.response ? next.response : next
          if (body && typeof body.content === 'string') {
            configText.value = body.content
            configSaved.value = body.content
            useCustom.value = body.custom === true
            useCustomSaved.value = useCustom.value
          }
        } catch (reason) {
          error.value = reason instanceof Error ? reason.message : String(reason)
        }
      }
      async function saveSettings() {
        if (busy.value) return
        saveMode.value = 'form'
        if (!formValid.value) return
        busy.value = 'save'
        try {
          if (await props.host.saveSettings()) {
            useCustom.value = false
            useCustomSaved.value = false
            saved.value = snapshot()
            message.success(labels.saved)
            await refresh()
            await loadConfig()
          }
        } finally { busy.value = '' }
      }
      async function saveFile() {
        if (busy.value) return
        saveMode.value = 'file'
        if (!fileValid.value) return
        busy.value = 'save-file'
        try {
          if (await props.host.saveSettings()) {
            useCustom.value = true
            useCustomSaved.value = true
            configSaved.value = configText.value
            saved.value = snapshot()
            message.success(labels.fileSaved)
            await refresh()
          }
        } finally { busy.value = '' }
      }

      onMounted(() => { void refresh(true); void loadConfig(); timer = window.setInterval(() => { void refresh(false) }, 4000) })
      onBeforeUnmount(() => { unregister(); if (timer !== null) window.clearInterval(timer) })

      const stack = (nodes) => h(NSpace, { vertical: true, size: 16, itemStyle: { width: '100%' } }, { default: () => nodes })
      return () => {
        const endpoint = status.value.remoteAddr || ''
        return h('section', { class: 'tn-page' }, [
        h('div', { class: 'tn-heading' }, [
          h('p', labels.description),
          h(NButton, { secondary: true, size: 'small', loading: busy.value === 'refresh', disabled: Boolean(busy.value && busy.value !== 'refresh'), onClick: () => refresh(true) }, { default: () => labels.refresh }),
        ]),
        error.value ? h(NAlert, { type: 'error', showIcon: false }, { default: () => error.value }) : null,
        h(NTabs, { type: 'line', value: tab.value, 'onUpdate:value': (value) => { tab.value = value; if (value === 'file') void loadConfig() } }, { default: () => [
          h(NTabPane, { name: 'form', tab: labels.formTab }, { default: () => stack([
            h(NSpin, { show: loading.value && busy.value === 'refresh' }, { default: () => h(NCard, { size: 'small', class: 'tn-status' }, { default: () => [
              h(NTag, { size: 'small', type: status.value.ready ? (status.value.running === false ? 'error' : 'success') : 'warning', bordered: false }, { default: () => status.value.ready ? (status.value.running === false ? labels.stopped : labels.ready) : labels.missing }),
              endpoint ? h('code', { class: 'tn-endpoint' }, endpoint) : null,
              useCustom.value ? h(NTag, { size: 'small', bordered: false }, { default: () => labels.fileTab }) : null,
            ] }) }),
            h(NCard, { size: 'small', title: labels.settings }, { default: () => [
              h('label', { class: 'tn-switch' }, [h('span', labels.enabled), h(NSwitch, { value: serviceEnabled.value, disabled: Boolean(busy.value), 'onUpdate:value': (value) => { serviceEnabled.value = value } })]),
              h('div', { class: 'tn-grid' }, [
                h('label', { class: 'tn-span' }, [h('span', labels.remoteAddr), h(NInput, { value: remoteAddr.value, placeholder: 'rathole.example.com:2333', maxlength: 253, disabled: Boolean(busy.value), 'onUpdate:value': (value) => { remoteAddr.value = value } })]),
                h('label', { class: 'tn-span' }, [h('span', labels.token), h(NInput, { value: token.value, type: 'password', showPasswordOn: 'click', placeholder: '', maxlength: 4096, disabled: Boolean(busy.value), 'onUpdate:value': (value) => { token.value = value } })]),
                h('label', [h('span', labels.transport), h(NSelect, { value: transport.value, options: transportOptions, disabled: Boolean(busy.value), 'onUpdate:value': (value) => { transport.value = value } })]),
              ]),
            ] }),
            h(NCard, { size: 'small', title: labels.services }, {
              'header-extra': () => h(NButton, { size: 'small', disabled: services.value.length >= 16 || Boolean(busy.value), onClick: () => { services.value = [...services.value, { name: `onekvm-${services.value.length + 1}`, type: 'tcp', local_addr: '127.0.0.1:443' }] } }, { default: () => labels.add }),
              default: () => services.value.length === 0 ? h('span', { class: 'tn-muted' }, labels.empty) : h(NSpace, { vertical: true, size: 12, itemStyle: { width: '100%' } }, { default: () => services.value.map((service, index) => h(NCard, { size: 'small', embedded: true, title: service.name || labels.name, key: `${index}` }, {
                'header-extra': () => h(NButton, { size: 'small', quaternary: true, type: 'error', disabled: Boolean(busy.value), onClick: () => { services.value = services.value.filter((_, current) => current !== index) } }, { default: () => labels.remove }),
                default: () => h('div', { class: 'tn-grid' }, [
                  h('label', [h('span', labels.name), h(NInput, { value: service.name, maxlength: 32, placeholder: 'web', disabled: Boolean(busy.value), 'onUpdate:value': (value) => { service.name = value } })]),
                  h('label', [h('span', labels.type), h(NSelect, { value: service.type, options: typeOptions, disabled: Boolean(busy.value), 'onUpdate:value': (value) => { service.type = value } })]),
                  h('label', { class: 'tn-span' }, [h('span', labels.localAddr), h(NInput, { value: service.local_addr, maxlength: 253, placeholder: '127.0.0.1:443', disabled: Boolean(busy.value), 'onUpdate:value': (value) => { service.local_addr = value } })]),
                ]),
              })) }),
            }),
            h('div', { class: 'tn-save' }, [h(NButton, { type: 'primary', loading: busy.value === 'save', disabled: !formDirty.value || !formValid.value || Boolean(busy.value && busy.value !== 'save'), onClick: saveSettings }, { default: () => labels.save })]),
          ]) }),
          h(NTabPane, { name: 'file', tab: labels.fileTab }, { default: () => h(NCard, { size: 'small', title: labels.fileName }, { default: () => [
            h('p', { class: 'tn-muted' }, labels.fileHint),
            useCustom.value ? h(NAlert, { type: 'info', showIcon: false }, { default: () => labels.fileActive }) : null,
            h(NInput, { type: 'textarea', value: configText.value, rows: 18, disabled: Boolean(busy.value), inputProps: { spellcheck: false, class: 'tn-config' }, 'onUpdate:value': (value) => { configText.value = value } }),
            h('div', { class: 'tn-save' }, [
              h(NButton, { secondary: true, disabled: !useCustom.value || !formValid.value || Boolean(busy.value), onClick: saveSettings }, { default: () => labels.useForm }),
              h(NButton, { type: 'primary', loading: busy.value === 'save-file', disabled: !fileDirty.value || !fileValid.value || Boolean(busy.value && busy.value !== 'save-file'), onClick: saveFile }, { default: () => labels.save }),
            ]),
          ] }) }),
        ] }),
      ])
      }
    },
  })

  runtime.register('rathole', {
    apiVersion: 1,
    component: Page,
    styles: [`
      .tn-page { display: grid; gap: 16px; container-type: inline-size; }
      .tn-page .n-tab-pane { padding-top: 12px; }
      .tn-page .n-space { width: 100%; }
      .tn-page .n-card { box-shadow: none; }
      .tn-page .n-card > .n-card-content { display: grid; gap: 12px; }
      .tn-page .tn-status > .n-card-content { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }
      .tn-heading { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
      .tn-heading p { margin: 0; max-width: 68ch; color: var(--n-text-color-3, #888); font-size: 13px; line-height: 1.45; }
      .tn-endpoint { min-width: 0; overflow: hidden; color: var(--n-text-color-1, #e5e7eb); font-family: var(--onekvm-font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, monospace); font-size: 13px; font-variant-numeric: tabular-nums; line-height: 1.4; text-overflow: ellipsis; white-space: nowrap; }
      .tn-page .n-card-header__main { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .tn-muted, .tn-page .n-card small { margin: 0; color: var(--n-text-color-3, #888); font-size: 12px; line-height: 1.45; }
      .tn-page .n-card > .n-card-content > p.tn-muted { font-size: 13px; }
      .tn-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 12px 14px; }
      .tn-grid > label, .tn-field { display: grid; gap: 6px; min-width: 0; font-size: 13px; }
      .tn-switch { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 36px; font-size: 13px; }
      .tn-span { grid-column: 1 / -1; }
      .tn-save { display: flex; justify-content: flex-end; gap: 8px; }
      .tn-page .n-input__textarea-el { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
      @container (min-width: 560px) { .tn-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
      @container (max-width: 420px) {
        .tn-heading { flex-direction: column; align-items: stretch; }
      }
    `],
  })
})()
