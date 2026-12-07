| device | suite | check | result | note |
|---|---|---|---|---|
| desktop | chat-composer | send-button-appears | PASS |  |
| desktop | chat-composer | click-send | PASS |  |
| desktop | chat-composer | enter-sends | PASS |  |
| desktop | chat-composer | shift-enter-newline | PASS |  |
| desktop | chat-composer | ime-enter-does-not-send | PASS |  |
| desktop | chat-composer | chinese-text-roundtrip | PASS |  |
| desktop | chat-composer | whitespace-not-sendable | PASS |  |
| desktop | chat-composer | second-message-after-answer | PASS |  |
| desktop | chat-composer | send-after-answer-with-status-words | PASS |  |
| desktop | chat-composer | stop-while-streaming | PASS |  |
| desktop | chat-composer | type-while-streaming | PASS |  |
| desktop | chat-composer | paste-text | PASS |  |
| desktop | chat-composer | paste-long-text | PASS |  |
| desktop | chat-composer | server-error-recovers | PASS |  |
| desktop | chat-composer | copy-answer | PASS |  |
| desktop | chat-composer | mobile-send | PASS |  |
| desktop | chat-composer | model-picker | PASS | picked GPT-4.1 Mini; request model=openai/gpt-4.1-mini |
| desktop | chat-composer | keyboard-open-keeps-composer-visible | PASS | skipped (desktop) |
| desktop | chat-composer | long-unbroken-answer-no-overflow | PASS |  |
| desktop | chat-composer | scroll-long-conversation | PASS |  |
| desktop | chat-composer | send-tap-target-size | PASS | 36x36px |
| desktop | embed | window-greeting-contrast@light | PASS | greeting 17.7:1, input 17.7:1 |
| desktop | embed | window-greeting-contrast@dark | PASS | greeting 17.7:1, input 17.7:1 |
| desktop | embed | window-send-and-answer | PASS |  |
| desktop | embed | window-enter-sends | PASS |  |
| desktop | embed | window-type-while-answering | PASS |  |
| desktop | embed | window-send-disabled-empty | PASS |  |
| desktop | embed | widget-script-injects-launcher | PASS | launcher buttons=9 |
| desktop | embed | demo-page-contrast | PASS | heading 17.7:1 |
| desktop | pages | home | PASS | HTTP 200, final / |
| desktop | pages | auth | PASS | HTTP 200, final /auth |
| desktop | pages | signup | PASS | HTTP 200, final /auth/signup |
| desktop | pages | verify-email | PASS | HTTP 200, final /auth/verify-email |
| desktop | pages | pricing | PASS | HTTP 200, final /pricing |
| desktop | pages | pricing-stripe | PASS | HTTP 200, final /pricing-stripe |
| desktop | pages | embed-window | PASS | HTTP 200, final /embed/window |
| desktop | pages | embed-demo | PASS | HTTP 200, final /embed/demo |
| desktop | pages | source-unavailable | PASS | HTTP 200, final /source-unavailable |
| desktop | pages | shared-unknown | PASS | HTTP 200, final /shared/00000000-0000-4000-8000-000000000000 |
| desktop | pages | not-found | PASS | HTTP 404, final /this-page-does-not-exist |
| desktop | pages | auth-wrong-password-shows-error | PASS |  |
| desktop | pages | auth-empty-submit-blocked | PASS |  |
| desktop | shell | sidebar-open-close | PASS |  |
| desktop | shell | new-chat-resets | PASS |  |
| desktop | shell | theme-toggle | PASS | light -> dark |
| desktop | shell | incognito-toggle | PASS | banner shown; aria-pressed=true (a11y: state not exposed when null) |
| desktop | shell | settings-open-close | PASS |  |
| desktop | shell | settings-escape-after-select | PASS |  |
| desktop | shell | account-menu-keyboard | PASS |  |
| desktop | shell | language-switch-zh | PASS | placeholder=询问任何问题 |
| desktop | shell | web-search-toggle-in-request | PASS |  |
| desktop | shell | upload-menu | PASS | file inputs=8; menu=Upload image Upload temporary document |
| desktop | shell | image-mode-toggle | PASS | placeholder Ask anything -> Ask anything; aria-pressed=null |
| desktop | shell | voice-entry-no-crash | PASS | shows an unavailable/error message |
| desktop | shell | settings-modal-fits-phone | PASS | skipped (desktop) |
| desktop | shell | sidebar-drawer-dismiss | PASS | skipped (desktop) |
| desktop | shell | theme-first-visit-light-os | PASS | {"first":"light","settled":"light","stored":null} |
| desktop | shell | theme-first-visit-dark-os | PASS | {"first":"dark","settled":"dark","stored":null} |
| desktop | shell | theme-stored-choice-wins | PASS | {"first":"light","settled":"light","stored":"light"} |
| iphone15 | chat-composer | send-button-appears | PASS |  |
| iphone15 | chat-composer | click-send | PASS |  |
| iphone15 | chat-composer | enter-sends | PASS |  |
| iphone15 | chat-composer | shift-enter-newline | PASS |  |
| iphone15 | chat-composer | ime-enter-does-not-send | PASS |  |
| iphone15 | chat-composer | chinese-text-roundtrip | PASS |  |
| iphone15 | chat-composer | whitespace-not-sendable | PASS |  |
| iphone15 | chat-composer | second-message-after-answer | PASS |  |
| iphone15 | chat-composer | send-after-answer-with-status-words | PASS |  |
| iphone15 | chat-composer | stop-while-streaming | PASS |  |
| iphone15 | chat-composer | type-while-streaming | PASS |  |
| iphone15 | chat-composer | paste-text | PASS |  |
| iphone15 | chat-composer | paste-long-text | PASS |  |
| iphone15 | chat-composer | server-error-recovers | PASS |  |
| iphone15 | chat-composer | copy-answer | PASS |  |
| iphone15 | chat-composer | mobile-send | PASS |  |
| iphone15 | chat-composer | model-picker | PASS | picked GPT-4.1 Mini; request model=openai/gpt-4.1-mini |
| iphone15 | chat-composer | keyboard-open-keeps-composer-visible | PASS |  |
| iphone15 | chat-composer | long-unbroken-answer-no-overflow | PASS |  |
| iphone15 | chat-composer | scroll-long-conversation | PASS |  |
| iphone15 | chat-composer | send-tap-target-size | PASS | 44x44px |
| iphone15 | embed | window-greeting-contrast@light | PASS | greeting 17.7:1, input 17.7:1 |
| iphone15 | embed | window-greeting-contrast@dark | PASS | greeting 17.7:1, input 17.7:1 |
| iphone15 | embed | window-send-and-answer | PASS |  |
| iphone15 | embed | window-enter-sends | PASS |  |
| iphone15 | embed | window-type-while-answering | PASS |  |
| iphone15 | embed | window-send-disabled-empty | PASS |  |
| iphone15 | embed | widget-script-injects-launcher | PASS | launcher buttons=9 |
| iphone15 | embed | demo-page-contrast | PASS | heading 17.7:1 |
| iphone15 | pages | home | PASS | HTTP 200, final / |
| iphone15 | pages | auth | PASS | HTTP 200, final /auth |
| iphone15 | pages | signup | PASS | HTTP 200, final /auth/signup |
| iphone15 | pages | verify-email | PASS | HTTP 200, final /auth/verify-email |
| iphone15 | pages | pricing | PASS | HTTP 200, final /pricing |
| iphone15 | pages | pricing-stripe | PASS | HTTP 200, final /pricing-stripe |
| iphone15 | pages | embed-window | PASS | HTTP 200, final /embed/window |
| iphone15 | pages | embed-demo | PASS | HTTP 200, final /embed/demo |
| iphone15 | pages | source-unavailable | PASS | HTTP 200, final /source-unavailable |
| iphone15 | pages | shared-unknown | PASS | HTTP 200, final /shared/00000000-0000-4000-8000-000000000000 |
| iphone15 | pages | not-found | PASS | HTTP 404, final /this-page-does-not-exist |
| iphone15 | pages | auth-wrong-password-shows-error | PASS |  |
| iphone15 | pages | auth-empty-submit-blocked | PASS |  |
| iphone15 | shell | sidebar-open-close | PASS |  |
| iphone15 | shell | new-chat-resets | PASS |  |
| iphone15 | shell | theme-toggle | PASS | light -> dark |
| iphone15 | shell | incognito-toggle | PASS | banner shown; aria-pressed=n/a (phone toolbar) (a11y: state not exposed when null) |
| iphone15 | shell | settings-open-close | PASS |  |
| iphone15 | shell | settings-escape-after-select | PASS |  |
| iphone15 | shell | account-menu-keyboard | PASS |  |
| iphone15 | shell | language-switch-zh | PASS | placeholder=询问任何问题 |
| iphone15 | shell | web-search-toggle-in-request | PASS |  |
| iphone15 | shell | upload-menu | PASS | file inputs=4; menu=Upload image Upload temporary document |
| iphone15 | shell | image-mode-toggle | PASS | placeholder Ask anything -> Ask anything; aria-pressed=null |
| iphone15 | shell | voice-entry-no-crash | PASS | shows an unavailable/error message |
| iphone15 | shell | settings-modal-fits-phone | PASS | dialog 362x606, close 44x44px |
| iphone15 | shell | sidebar-drawer-dismiss | PASS | tap outside closes the drawer |
| iphone15 | shell | theme-first-visit-light-os | PASS | {"first":"light","settled":"light","stored":null} |
| iphone15 | shell | theme-first-visit-dark-os | PASS | {"first":"dark","settled":"dark","stored":null} |
| iphone15 | shell | theme-stored-choice-wins | PASS | {"first":"light","settled":"light","stored":"light"} |
| pixel7 | chat-composer | send-button-appears | PASS |  |
| pixel7 | chat-composer | click-send | PASS |  |
| pixel7 | chat-composer | enter-sends | PASS |  |
| pixel7 | chat-composer | shift-enter-newline | PASS |  |
| pixel7 | chat-composer | ime-enter-does-not-send | PASS |  |
| pixel7 | chat-composer | chinese-text-roundtrip | PASS |  |
| pixel7 | chat-composer | whitespace-not-sendable | PASS |  |
| pixel7 | chat-composer | second-message-after-answer | PASS |  |
| pixel7 | chat-composer | send-after-answer-with-status-words | PASS |  |
| pixel7 | chat-composer | stop-while-streaming | PASS |  |
| pixel7 | chat-composer | type-while-streaming | PASS |  |
| pixel7 | chat-composer | paste-text | PASS |  |
| pixel7 | chat-composer | paste-long-text | PASS |  |
| pixel7 | chat-composer | server-error-recovers | PASS |  |
| pixel7 | chat-composer | copy-answer | PASS |  |
| pixel7 | chat-composer | mobile-send | PASS |  |
| pixel7 | chat-composer | model-picker | PASS | picked GPT-4.1 Mini; request model=openai/gpt-4.1-mini |
| pixel7 | chat-composer | keyboard-open-keeps-composer-visible | PASS |  |
| pixel7 | chat-composer | long-unbroken-answer-no-overflow | PASS |  |
| pixel7 | chat-composer | scroll-long-conversation | PASS |  |
| pixel7 | chat-composer | send-tap-target-size | PASS | 44x44px |
| pixel7 | embed | window-greeting-contrast@light | PASS | greeting 17.7:1, input 17.7:1 |
| pixel7 | embed | window-greeting-contrast@dark | PASS | greeting 17.7:1, input 17.7:1 |
| pixel7 | embed | window-send-and-answer | PASS |  |
| pixel7 | embed | window-enter-sends | PASS |  |
| pixel7 | embed | window-type-while-answering | PASS |  |
| pixel7 | embed | window-send-disabled-empty | PASS |  |
| pixel7 | embed | widget-script-injects-launcher | PASS | launcher buttons=9 |
| pixel7 | embed | demo-page-contrast | PASS | heading 17.7:1 |
| pixel7 | pages | home | PASS | HTTP 200, final / |
| pixel7 | pages | auth | PASS | HTTP 200, final /auth |
| pixel7 | pages | signup | PASS | HTTP 200, final /auth/signup |
| pixel7 | pages | verify-email | PASS | HTTP 200, final /auth/verify-email |
| pixel7 | pages | pricing | PASS | HTTP 200, final /pricing |
| pixel7 | pages | pricing-stripe | PASS | HTTP 200, final /pricing-stripe |
| pixel7 | pages | embed-window | PASS | HTTP 200, final /embed/window |
| pixel7 | pages | embed-demo | PASS | HTTP 200, final /embed/demo |
| pixel7 | pages | source-unavailable | PASS | HTTP 200, final /source-unavailable |
| pixel7 | pages | shared-unknown | PASS | HTTP 200, final /shared/00000000-0000-4000-8000-000000000000 |
| pixel7 | pages | not-found | PASS | HTTP 404, final /this-page-does-not-exist |
| pixel7 | pages | auth-wrong-password-shows-error | PASS |  |
| pixel7 | pages | auth-empty-submit-blocked | PASS |  |
| pixel7 | shell | sidebar-open-close | PASS |  |
| pixel7 | shell | new-chat-resets | PASS |  |
| pixel7 | shell | theme-toggle | PASS | light -> dark |
| pixel7 | shell | incognito-toggle | PASS | banner shown; aria-pressed=n/a (phone toolbar) (a11y: state not exposed when null) |
| pixel7 | shell | settings-open-close | PASS |  |
| pixel7 | shell | settings-escape-after-select | PASS |  |
| pixel7 | shell | account-menu-keyboard | PASS |  |
| pixel7 | shell | language-switch-zh | PASS | placeholder=询问任何问题 |
| pixel7 | shell | web-search-toggle-in-request | PASS |  |
| pixel7 | shell | upload-menu | PASS | file inputs=4; menu=Upload image Upload temporary document |
| pixel7 | shell | image-mode-toggle | PASS | placeholder Ask anything -> Ask anything; aria-pressed=null |
| pixel7 | shell | voice-entry-no-crash | PASS | shows an unavailable/error message |
| pixel7 | shell | settings-modal-fits-phone | PASS | dialog 379x772, close 44x44px |
| pixel7 | shell | sidebar-drawer-dismiss | PASS | tap outside closes the drawer |
| pixel7 | shell | theme-first-visit-light-os | PASS | {"first":"light","settled":"light","stored":null} |
| pixel7 | shell | theme-first-visit-dark-os | PASS | {"first":"dark","settled":"dark","stored":null} |
| pixel7 | shell | theme-stored-choice-wins | PASS | {"first":"light","settled":"light","stored":"light"} |
