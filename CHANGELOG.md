## [6.10.2](https://github.com/Atom-Learning/theme/compare/v6.10.1...v6.10.2) (2026-12-17)


### Bug Fixes

* **sizes:** tighter base line heights from xl up ([9f2ab1a](https://github.com/Atom-Learning/theme/commit/9f2ab1a9d316eb1f032be940d8e17d233447117a))

## [6.10.1](https://github.com/Atom-Learning/theme/compare/v6.10.0...v6.10.1) (2026-12-16)


### Bug Fixes

* **sizes:** tighten reports line heights ([cae944e](https://github.com/Atom-Learning/theme/commit/cae944ec0a4f36dcbb60b9c83cf5a94345416472))

# [6.10.0](https://github.com/Atom-Learning/theme/compare/v6.9.0...v6.10.0) (2026-12-16)


### Bug Fixes

* **sizes:** reports sm and 4xl line heights closer to previous ([a7d85ac](https://github.com/Atom-Learning/theme/commit/a7d85aca2c3b5a2a2b84fce6a141ababc9228a39))


### Features

* **sizes:** line heights on a 4px grid ([f1317fd](https://github.com/Atom-Learning/theme/commit/f1317fdd659a57a49cce3709080a91d52093d555))

# [6.9.0](https://github.com/Atom-Learning/theme/compare/v6.8.0...v6.9.0) (2026-12-15)


### Features

* **roles:** data-color-page scopes the page background ([594a235](https://github.com/Atom-Learning/theme/commit/594a235a16dbd3a3106951ebafb110eef0b0abee))

# [6.8.0](https://github.com/Atom-Learning/theme/compare/v6.7.0...v6.8.0) (2026-12-02)


### Bug Fixes

* **colors:** darken danger 800 to meet WCAG AA contrast on white ([dd5a3aa](https://github.com/Atom-Learning/theme/commit/dd5a3aad99d8004620184689df7e6ac2c44b3246)), closes [#78](https://github.com/Atom-Learning/theme/issues/78)


### Features

* ship a role guide (roles.md) in the package ([eb781f4](https://github.com/Atom-Learning/theme/commit/eb781f48f3d6edc4f53eca01f04becde04438d67))

# [6.7.0](https://github.com/Atom-Learning/theme/compare/v6.6.0...v6.7.0) (2026-12-01)


### Features

* media roles for content over photos and video ([f6f02b2](https://github.com/Atom-Learning/theme/commit/f6f02b2a2c3a582944119ac6ca13fd8fe8723de5))

# [6.6.0](https://github.com/Atom-Learning/theme/compare/v6.5.1...v6.6.0) (2026-11-30)


### Features

* keep our shadow scale (deprecated); give the roles Tailwind's values ([b47be3f](https://github.com/Atom-Learning/theme/commit/b47be3f7be5f19c4cfc248cd7c9fe6820fbe721d))
* shadow roles as [@theme](https://github.com/theme) tokens, so each has a Tailwind class ([60b859a](https://github.com/Atom-Learning/theme/commit/60b859a42d15bb53c217b7f044123da271c96f3a))

## [6.5.1](https://github.com/Atom-Learning/theme/compare/v6.5.0...v6.5.1) (2026-11-30)


### Bug Fixes

* darken warning accent text on hover and press ([5eee116](https://github.com/Atom-Learning/theme/commit/5eee1169955bbc42c3c91f1a09a1bc5eba64010f))
* give warning the orange hue's accent text ([dfeff4f](https://github.com/Atom-Learning/theme/commit/dfeff4fc9c5886c8378344574d0fbeadb1995356))

# [6.5.0](https://github.com/Atom-Learning/theme/compare/v6.4.0...v6.5.0) (2026-11-30)


### Bug Fixes

* darken yellow-800 and lime-800 instead of moving their text to 900 ([97e2903](https://github.com/Atom-Learning/theme/commit/97e2903e97c0449e6bfc9437aa1275b6f8dad3f6))


### Features

* bright hues' accent text and a faint text role ([bd1714b](https://github.com/Atom-Learning/theme/commit/bd1714be925817f05e890250a9ccb2310a31c054))

# [6.4.0](https://github.com/Atom-Learning/theme/compare/v6.3.0...v6.4.0) (2026-11-29)


### Features

* border-surface role for a ring in the surface colour ([fd26328](https://github.com/Atom-Learning/theme/commit/fd26328a336cebb0d627feb9c0b281889256241e))
* bright hues keep a light solid fill under dark text ([dc40a51](https://github.com/Atom-Learning/theme/commit/dc40a5196647ccc1f87f769a6dd14f8de332f49b))
* categoricalHues, an ordered hue list for telling items apart ([111546f](https://github.com/Atom-Learning/theme/commit/111546ff9fc0514628d7ef21d586d74fa2eb8c3d))

# [6.3.0](https://github.com/Atom-Learning/theme/compare/v6.2.0...v6.3.0) (2026-11-26)


### Bug Fixes

* leave the Slack plugin out of beta releases ([d5022c7](https://github.com/Atom-Learning/theme/commit/d5022c7312c3e370d40ecdb7dd542b60d436b474))
* name the repository in package.json for npm provenance ([867a6df](https://github.com/Atom-Learning/theme/commit/867a6dfb9f9a4351351cc53ce753797890c2bf57))
* pin remaining subject colours, grey-1100 hue back to 0 ([17441a1](https://github.com/Atom-Learning/theme/commit/17441a1f2ae9b6add98659695ef317f5566228d8))
* pin subject colours to their previous values ([813c259](https://github.com/Atom-Learning/theme/commit/813c2597246dcc1140bd76190df3c7f16e03174e))
* publish to the npm registry explicitly ([c210da3](https://github.com/Atom-Learning/theme/commit/c210da38f75a760695d8d7d958a420c0cf0d4747))
* role tokens read no legacy aliases; school page colour set directly ([cb4a2c8](https://github.com/Atom-Learning/theme/commit/cb4a2c8dc205988dda91c20f92b6ce150479c3fc))


### Features

* add a neutral tone to the accent scopes ([c8f5f69](https://github.com/Atom-Learning/theme/commit/c8f5f6932fb6e0ee9dc25c02033dfbcca5afd217))
* data-brand scopes, light role tokens, accent scopes, palette fixes ([636fc5d](https://github.com/Atom-Learning/theme/commit/636fc5d35813ef7a45474b41c19683a933ed8e74))
* deprecate the text and background alias colours ([054bef9](https://github.com/Atom-Learning/theme/commit/054bef9cf8880e0b43bc95c0df6220209c06145b))
* disabled colour roles ([5d8bd03](https://github.com/Atom-Learning/theme/commit/5d8bd03416cbefcbf391bbd037d6b761bcc64200))
* focus roles use blue in every brand ([172ca19](https://github.com/Atom-Learning/theme/commit/172ca1948da9c3bd50eadc288dcd4f1fa50e0027))
* make the accent emphasis fill the darkest step ([28cacc0](https://github.com/Atom-Learning/theme/commit/28cacc048c4485437ac92593a7fcf3a5605c3c7d))
* shadow roles and the remaining roles components use ([1331885](https://github.com/Atom-Learning/theme/commit/1331885f8d7b7f9f237921c793e5263ea5ab58db))
* status border roles are the status base colour ([f07a52e](https://github.com/Atom-Learning/theme/commit/f07a52e7afbcf5cc6a0d2e4a7ac6167f5c9a9c8f))


### Reverts

* yellow targeted fixes and subject colour pinning ([53ae567](https://github.com/Atom-Learning/theme/commit/53ae5677737a0b3fc4626f6e7aa2bf366199ccdc))
