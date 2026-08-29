(() => {
  const runtime = window.OneKVMPluginUI.v1
  const { computed, defineComponent, h, onBeforeUnmount, onMounted, ref } = runtime.vue
  const { NAlert, NButton, NInput, NSelect, NSpin, NSwitch, NTag, useMessage } = runtime.naive
  const labels = runtime.i18n.createMessages({
    'zh-TW': { title: 'rathole', description: '連到自建 rathole，轉發本機服務。', status: '連線狀態', ready: '已設定，等待連線', missing: '尚未填寫伺服器或權杖', none: '未設定', server: '伺服器', transport: '傳輸', services: '服務', empty: '尚未新增服務。', add: '新增', remove: '移除', name: '名稱', type: '類型', localAddr: '本機位址', settings: '連線設定', enabled: '啟用 rathole 用戶端', remoteAddr: '伺服器位址', remoteHint: '例如 rathole.example.com:2333', token: '預設權杖', save: '儲存設定', saved: 'rathole 設定已儲存。', refresh: '重新整理' },
    zh: { title: 'rathole', description: '连到自建 rathole，转发本机服务。', status: '连接状态', ready: '已配置，等待连接', missing: '尚未填写服务器或令牌', none: '未设置', server: '服务端', transport: '传输', services: '服务', empty: '尚未添加服务。', add: '添加', remove: '移除', name: '名称', type: '类型', localAddr: '本机地址', settings: '连接设置', enabled: '启用 rathole 客户端', remoteAddr: '服务端地址', remoteHint: '例如 rathole.example.com:2333', token: '默认令牌', save: '保存设置', saved: 'rathole 设置已保存。', refresh: '刷新' },
    en: { title: 'rathole', description: 'Connect to a self-hosted rathole server and forward local services.', status: 'Connection status', ready: 'Configured, waiting to connect', missing: 'Server or token is missing', none: 'Not set', server: 'Server', transport: 'Transport', services: 'Services', empty: 'No services have been added.', add: 'Add', remove: 'Remove', name: 'Name', type: 'Type', localAddr: 'Local address', settings: 'Connection settings', enabled: 'Enable rathole client', remoteAddr: 'Server address', remoteHint: 'For example rathole.example.com:2333', token: 'Default token', save: 'Save settings', saved: 'rathole settings saved.', refresh: 'Refresh' },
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
      const status = ref({ ready: false, remoteAddr: '', transport: 'tcp', serviceCount: 0 })
      const loading = ref(false)
      const busy = ref('')
      const error = ref('')
      const saved = ref('')
      const message = useMessage()
      let timer = null

      const snapshot = () => JSON.stringify([serviceEnabled.value, remoteAddr.value, token.value, transport.value, services.value])
      saved.value = snapshot()
      const dirty = computed(() => snapshot() !== saved.value)
      const valid = computed(() => remoteAddr.value.length <= 253 && token.value.length <= 4096 &&
        transport.value === 'tcp' &&
        services.value.length <= 16 && services.value.every((service) => namePattern.test(service.name) && service.local_addr.length > 0 && service.local_addr.length <= 253))

      const unregister = props.host.registerSettings({
        dirty, valid, showHostActions: false,
        collect: () => ({ service_enabled: serviceEnabled.value, remote_addr: remoteAddr.value, token: token.value, transport: transport.value, services_json: JSON.stringify(services.value) }),
        reset: (settings) => {
          serviceEnabled.value = settings.service_enabled !== false
          remoteAddr.value = String(settings.remote_addr || '')
          token.value = String(settings.token || '')
          transport.value = String(settings.transport || 'tcp')
          services.value = parseServices(settings)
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

      async function saveSettings() {
        if (!valid.value || busy.value) return
        busy.value = 'save'
        try {
          if (await props.host.saveSettings()) { saved.value = snapshot(); message.success(labels.saved); await refresh() }
        } finally { busy.value = '' }
      }

      onMounted(() => { void refresh(true); timer = window.setInterval(() => { void refresh(false) }, 4000) })
      onBeforeUnmount(() => { unregister(); if (timer !== null) window.clearInterval(timer) })

      const valueRow = (label, value) => h('div', { class: 'rh-value' }, [h('small', label), value ? h('code', value) : h('span', { class: 'rh-muted' }, labels.none)])

      return () => h('section', { class: 'rh-page' }, [
        h('div', { class: 'rh-heading' }, [
          h('p', labels.description),
          h(NButton, { secondary: true, size: 'small', loading: busy.value === 'refresh', disabled: Boolean(busy.value && busy.value !== 'refresh'), onClick: () => refresh(true) }, { default: () => labels.refresh }),
        ]),
        error.value ? h(NAlert, { type: 'error', showIcon: false }, { default: () => error.value }) : null,
        h(NSpin, { show: loading.value && busy.value === 'refresh' }, { default: () => h('article', { class: 'rh-status' }, [
          h(NTag, { size: 'small', type: status.value.ready ? 'success' : 'warning', bordered: false }, { default: () => status.value.ready ? labels.ready : labels.missing }),
          h('div', { class: 'rh-values' }, [
            valueRow(labels.server, status.value.remoteAddr),
            valueRow(labels.transport, status.value.transport),
            valueRow(labels.services, String(status.value.serviceCount ?? 0)),
          ]),
        ]) }),
        h('article', { class: 'rh-settings' }, [
          h('strong', labels.settings),
          h('label', { class: 'rh-switch' }, [h('span', labels.enabled), h(NSwitch, { value: serviceEnabled.value, disabled: Boolean(busy.value), 'onUpdate:value': (value) => { serviceEnabled.value = value } })]),
          h('div', { class: 'rh-grid' }, [
            h('label', { class: 'rh-span' }, [h('span', labels.remoteAddr), h(NInput, { value: remoteAddr.value, maxlength: 253, disabled: Boolean(busy.value), 'onUpdate:value': (value) => { remoteAddr.value = value } }), h('small', labels.remoteHint)]),
            h('label', [h('span', labels.token), h(NInput, { value: token.value, type: 'password', showPasswordOn: 'click', maxlength: 4096, disabled: Boolean(busy.value), 'onUpdate:value': (value) => { token.value = value } })]),
            h('label', [h('span', labels.transport), h(NSelect, { value: transport.value, options: transportOptions, disabled: Boolean(busy.value), 'onUpdate:value': (value) => { transport.value = value } })]),
          ]),
        ]),
        h('article', { class: 'rh-settings' }, [
          h('div', { class: 'rh-status-title' }, [h('strong', labels.services), h(NButton, { size: 'small', disabled: services.value.length >= 16 || Boolean(busy.value), onClick: () => { services.value = [...services.value, { name: `onekvm-${services.value.length + 1}`, type: 'tcp', local_addr: '127.0.0.1:443' }] } }, { default: () => labels.add })]),
          services.value.length === 0 ? h('span', { class: 'rh-muted' }, labels.empty) : services.value.map((service, index) => h('div', { class: 'rh-item', key: `${service.name}-${index}` }, [
            h('div', { class: 'rh-grid' }, [
              h('label', [h('span', labels.name), h(NInput, { value: service.name, maxlength: 32, disabled: Boolean(busy.value), 'onUpdate:value': (value) => { service.name = value } })]),
              h('label', [h('span', labels.type), h(NSelect, { value: service.type, options: typeOptions, disabled: Boolean(busy.value), 'onUpdate:value': (value) => { service.type = value } })]),
              h('label', { class: 'rh-span' }, [h('span', labels.localAddr), h(NInput, { value: service.local_addr, maxlength: 253, disabled: Boolean(busy.value), 'onUpdate:value': (value) => { service.local_addr = value } })]),
            ]),
            h(NButton, { size: 'small', type: 'error', secondary: true, disabled: Boolean(busy.value), onClick: () => { services.value = services.value.filter((_, current) => current !== index) } }, { default: () => labels.remove }),
          ])),
          h('div', { class: 'rh-save' }, [h(NButton, { type: 'primary', loading: busy.value === 'save', disabled: !dirty.value || !valid.value || Boolean(busy.value && busy.value !== 'save'), onClick: saveSettings }, { default: () => labels.save })]),
        ]),
      ])
    },
  })

  runtime.register('rathole', {
    apiVersion: 1,
    component: Page,
    styles: [`
      .rh-page { display: grid; gap: 10px; }
      .rh-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
      .rh-heading p { margin: 0; color: var(--n-text-color-3, #888); font-size: 13px; line-height: 1.4; }
      .rh-status { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px; min-height: 36px; padding: 6px 12px; border: 1px solid var(--n-border-color, #444); border-radius: 6px; }
      .rh-settings { display: grid; gap: 12px; padding: 14px; border: 1px solid var(--n-border-color, #444); border-radius: 8px; }
      .rh-values { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px 18px; }
      .rh-grid { display: grid; grid-template-columns: minmax(0, 1fr); gap: 13px; }
      .rh-value { display: inline-flex; align-items: baseline; gap: 6px; min-width: 0; }
      .rh-status-title { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
      .rh-settings > label, .rh-grid > label { display: grid; gap: 7px; min-width: 0; }
      .rh-settings > label.rh-switch, .rh-grid > label.rh-switch { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
      .rh-value code { overflow-wrap: anywhere; color: var(--n-text-color-1, #e5e7eb); font-family: var(--onekvm-font-mono, ui-monospace, "SFMono-Regular", Menlo, Monaco, Consolas, "Liberation Mono", monospace); font-size: 13px; font-feature-settings: "tnum" 1, "zero" 1; font-variant-numeric: tabular-nums slashed-zero; font-weight: 500; line-height: 1.5; }
      .rh-value small, .rh-settings small, .rh-muted { color: var(--n-text-color-3, #888); }
      .rh-switch { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
      .rh-item { display: grid; gap: 10px; padding: 12px; border-radius: 7px; background: var(--n-color-modal, rgba(127,127,127,.08)); }
      .rh-save { display: flex; justify-content: flex-end; }
      @media (min-width: 720px) { .rh-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .rh-span { grid-column: 1 / -1; } }
      @media (max-width: 719px) { .rh-values { grid-template-columns: 1fr; } .rh-heading { flex-direction: column; } }
    `],
  })
})()
