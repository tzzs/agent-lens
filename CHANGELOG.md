# Changelog

## [1.3.0](https://github.com/tzzs/agent-lens/compare/v1.2.0...v1.3.0) (2026-12-17)


### Features

* **harness:** measure agent performance and reliability from session data ([#24](https://github.com/tzzs/agent-lens/issues/24)) ([505203c](https://github.com/tzzs/agent-lens/commit/505203cd78eedd4dcb45b09f8a403dc5d29d9ec8))


### Bug Fixes

* **harness:** partition observed session endings and correct metric evidence ([#26](https://github.com/tzzs/agent-lens/issues/26)) ([efa3ad7](https://github.com/tzzs/agent-lens/commit/efa3ad720a902ff247d524bac76f999f3f833af2))

## [1.2.0](https://github.com/tzzs/agent-lens/compare/v1.1.0...v1.2.0) (2026-10-18)


### Features

* **adapters:** read the second store a model-switching setup leaves behind ([092d33e](https://github.com/tzzs/agent-lens/commit/092d33e6df0af9827bff498df2ab407418d26699))

## [1.1.0](https://github.com/tzzs/agent-lens/compare/v1.0.0...v1.1.0) (2026-10-18)


### Features

* drop the host-split and coverage banners from the first screen ([e8e10b2](https://github.com/tzzs/agent-lens/commit/e8e10b2ee913f3a5163127a0d819d7e6bc61d241))
* proper names, all-time and custom ranges, and doctor figures that mean what they say ([0ebb0db](https://github.com/tzzs/agent-lens/commit/0ebb0dbbad98b3770f1476b6042916af1ffa5ac6))
* **web:** charts on the analysis pages, one motion vocabulary, steadier colours ([4d89d38](https://github.com/tzzs/agent-lens/commit/4d89d38aebf35af1a815779ae6745a5a72d608cc))
* **web:** dashboard flow, proper names, time ranges, analysis charts and motion ([0c567d7](https://github.com/tzzs/agent-lens/commit/0c567d7bba4733f520673a7a8f84bfed590972fa))
* **web:** keep the dashboard's filters in the URL and link each breakdown to its page ([4300328](https://github.com/tzzs/agent-lens/commit/4300328e2e07dee0d613976c8537da401c9637d2))


### Bug Fixes

* **adapter-claude-code:** trim the token count's separator tail by index ([71a2220](https://github.com/tzzs/agent-lens/commit/71a222078577253132a52f260a141f78bc88e116))
* **adapter-claude-code:** trim the token count's separator tail by index, not /[.,]+$/ ([fe4608f](https://github.com/tzzs/agent-lens/commit/fe4608f1e0def70c4c9d1d25f133582563ea755a))
* **adapter-zcode:** fill every placeholder, and ask for the empty tool directly ([6e54baa](https://github.com/tzzs/agent-lens/commit/6e54baad51846c5779d4d48e9bb8076ccbb48c85))
* **adapter-zcode:** fill every placeholder, and ask for the empty tool directly ([7eedced](https://github.com/tzzs/agent-lens/commit/7eedcedfe1c470508a84c3cab89cd0caae25a9e7))
* **adapters:** remove the five ReDoS shapes CodeQL scored as polynomial ([f05fc3a](https://github.com/tzzs/agent-lens/commit/f05fc3a763f2c024a75bd263739788e7795b927e))
* **adapters:** remove the five ReDoS shapes CodeQL scored as polynomial ([b7d5773](https://github.com/tzzs/agent-lens/commit/b7d5773d826bb588d8733ed332ce99a75235a038))
* **server:** report a session list cut short by its limit as truncated ([e981871](https://github.com/tzzs/agent-lens/commit/e981871b40c9fccae18a4baa5fe7eb90740212e9))

## 1.0.0 (2026-09-29)


### ⚠ BREAKING CHANGES

* **ingest:** derive identity, provenance and watermarks at the source of truth

### Features

* **adapter-claude-code:** resolve side-chain parents from the real foreign key ([136dba0](https://github.com/tzzs/agent-lens/commit/136dba0afa3047a83ac3ee7c7b7bf4714a007194))
* **adapter-codex:** add the Codex CLI adapter ([988b3ce](https://github.com/tzzs/agent-lens/commit/988b3cef3daa58b241545d3503051e0fd0c5092a))
* **adapter-opencode:** add the OpenCode adapter ([39968df](https://github.com/tzzs/agent-lens/commit/39968df955f37a50b6bde98d632edcd2311c7cda))
* **adapter-pi:** add Pi agent adapter with fixtures, snapshots and CLI wiring ([d927a08](https://github.com/tzzs/agent-lens/commit/d927a08dbaab28cc6cf4f7d8ce6d96ed25938647))
* **adapter-qoder:** add the Qoder adapter ([d0dc4c4](https://github.com/tzzs/agent-lens/commit/d0dc4c4bc9ea48eb5e8df3a31b2a9b160f193504))
* **adapter-workbuddy:** add the WorkBuddy adapter ([c8e667a](https://github.com/tzzs/agent-lens/commit/c8e667a61e0ebd1d30cc3f845510f6790acc9af9))
* **adapter:** add ZCode as the seventh agent ([ab7ada9](https://github.com/tzzs/agent-lens/commit/ab7ada9f30fdb201b4d06c31beb54dcea8e47a01))
* **adapter:** bind ZCode's subagent chains with the foreign key it already writes ([54b0476](https://github.com/tzzs/agent-lens/commit/54b04766b0a5bd3f4632956f333535c494a395d8))
* **adapter:** state ZCode compaction as an event, not a buried field ([9d2498e](https://github.com/tzzs/agent-lens/commit/9d2498e145538f61bccc01ed0b6784aa6251d2f4))
* **cli:** add `agl watch` for incremental rescans of live agent logs ([6eecb3a](https://github.com/tzzs/agent-lens/commit/6eecb3aa137945430a6c2e3e7927b8b5c4c24b88))
* **cli:** add agentlens command surface over the query cube ([26a812f](https://github.com/tzzs/agent-lens/commit/26a812f676848f5ccd27860234af6b8ffa5ee9db))
* **cli:** flesh out `agl doctor` with coverage, drift and fold diagnostics ([fc4c3a8](https://github.com/tzzs/agent-lens/commit/fc4c3a873ef4164621f4a6ca8056f42dfca2a8e2))
* **cli:** give scans a snapshot directory beside the database ([eff1183](https://github.com/tzzs/agent-lens/commit/eff1183ce6c16760c58cf1a5d91daffa7e108511))
* **cli:** lead the first screen with coverage and the host split ([116c50d](https://github.com/tzzs/agent-lens/commit/116c50db1a4ae2e96acae71f14fc8d4a1adb2ae2))
* **cli:** let --serve take a port, and only open a browser for a person ([a86a859](https://github.com/tzzs/agent-lens/commit/a86a859733e5c89ece74c74b9dd3d39b2c21a030))
* **cli:** let `pricing update --source` fetch the fallback, and point gaps at it ([61e9717](https://github.com/tzzs/agent-lens/commit/61e97176a69d0685777ed332153aab7e43e75cef))
* **cli:** make the export leg something Langfuse and Phoenix can ingest ([753e2fc](https://github.com/tzzs/agent-lens/commit/753e2fc0b84104ca688b97914d272e2718497769))
* **cli:** serve the dashboard from `agl --serve` ([221a059](https://github.com/tzzs/agent-lens/commit/221a0594131ec11ccddcbec92b45e73c8b503a8d))
* **cli:** serve the dashboard from the bare command, as §9 describes ([a441552](https://github.com/tzzs/agent-lens/commit/a441552d4b6b23fb8d56f8b066d016679dfaba46))
* **collector:** add incremental JSONL reader, SQLite high-water source and scan orchestrator ([c5f4a9c](https://github.com/tzzs/agent-lens/commit/c5f4a9c30de9270d971f8f09170084c8057d8004))
* **collector:** read third-party WAL stores through a snapshot copy ([c4a2cd3](https://github.com/tzzs/agent-lens/commit/c4a2cd3686544bcc3e3a65dd501921aa18e4ff93))
* **doctor:** compare the cost an agent claims with the price it outranks ([ccc56e7](https://github.com/tzzs/agent-lens/commit/ccc56e7bdfe99fab05d5a643deb75bdb1aa54782))
* **doctor:** report whether the stage-1 fold still describes events ([65166c8](https://github.com/tzzs/agent-lens/commit/65166c8ff01b16e6d5e04e37781b95dbe82df2f3))
* **event-model:** add request_id dedupe, project canonicalization, validation and OTel map ([42c343c](https://github.com/tzzs/agent-lens/commit/42c343cf782ce2254d6074d9530a256fca3e3ebe))
* **i18n:** add Chinese and English support to the dashboard ([7cf6c4f](https://github.com/tzzs/agent-lens/commit/7cf6c4f66a1fa34732c281e0612dffffba52b938))
* **i18n:** add the message catalog and the dashboard language runtime ([f8f8a1f](https://github.com/tzzs/agent-lens/commit/f8f8a1f105d212a6669be658088604378dc16f6e))
* **ingest:** derive identity, provenance and watermarks at the source of truth ([1c39487](https://github.com/tzzs/agent-lens/commit/1c394875cac57e4b99dbe04aa22911334f218b65))
* **ingest:** resolve subagent parents across sources from the stored rows ([7ba33b0](https://github.com/tzzs/agent-lens/commit/7ba33b0ae952ee4feee46135bf6a30bb44e47e41))
* **pricing:** add effective-dated price table, billing modes and litellm snapshot loader ([62229ef](https://github.com/tzzs/agent-lens/commit/62229ef52bd5ea84a53561538373232f176b584e))
* **pricing:** fill price gaps from an OpenRouter fallback snapshot ([f93e625](https://github.com/tzzs/agent-lens/commit/f93e62538b52fa627f63577c3f7d393d2d785450))
* **pricing:** generate the bundled snapshot from litellm instead of hand-writing it ([ecbcf1d](https://github.com/tzzs/agent-lens/commit/ecbcf1d34ce29ed9abab4681b8ae927acafc8eb6))
* **pricing:** let a billing mode be declared per model, and give a plan a price ([cdd5a15](https://github.com/tzzs/agent-lens/commit/cdd5a150d03fe07bdc37bcd96751b02b369dccfc))
* **pricing:** price unpriced models from an OpenRouter fallback source ([de61a41](https://github.com/tzzs/agent-lens/commit/de61a4161aa584457e4f50f92d7b3ecc99251e7d))
* **query:** add constrained aggregation cube with request_id dedupe ([18db5e0](https://github.com/tzzs/agent-lens/commit/18db5e0595a3b1e64e8f358444f3b5db8d081099))
* **query:** let plan credits reach a surface at all ([c0c33f6](https://github.com/tzzs/agent-lens/commit/c0c33f648b525a1335ef5e7464694f8ecca5c331))
* **query:** make the token aggregation a per-agent policy instead of one global rule ([45858c1](https://github.com/tzzs/agent-lens/commit/45858c1c9b6ea8a78ab5f4e1f2e24609fc3a5b4a))
* **query:** resolve reported-vs-computed cost inside the cube ([47b84cf](https://github.com/tzzs/agent-lens/commit/47b84cf1ec8bd2b721d1502895628427a759bed8))
* **schema:** add thread, reported-cost and credit fields from measurement round two ([5b785a2](https://github.com/tzzs/agent-lens/commit/5b785a259523759aea6adaa4d5792ce5a6c81481))
* **server:** add the loopback HTTP+SSE API behind the dashboard ([45e9141](https://github.com/tzzs/agent-lens/commit/45e91419f8f52571587772611b5dc3d25151b3b9))
* **server:** say which price source stands behind each models row ([e8e9b09](https://github.com/tzzs/agent-lens/commit/e8e9b097574a220b830db868e19fef9473bf2573))
* **storage:** add SQLite schema, numbered migrations and idempotent event writer ([8cf3cef](https://github.com/tzzs/agent-lens/commit/8cf3cef4fc0026db10965b5636cdd4ed185e65d4))
* **storage:** attribute pre-naming project rows from evidence at end of scan ([c4e6021](https://github.com/tzzs/agent-lens/commit/c4e60218ca824b665dded394bd94efa05f7fd7bf))
* **storage:** let a subagent proof name the spawn by its raw call id ([ffed341](https://github.com/tzzs/agent-lens/commit/ffed3410206b64a81e33741824539c153f50bfb0))
* **storage:** mint a per-install machine identity for the §2 entity tier ([3e15eaf](https://github.com/tzzs/agent-lens/commit/3e15eaf10abaaf9fdb9c148802510ced1c841473))
* **storage:** persist each agent's aggregation policy before its first row ([2c0e7f3](https://github.com/tzzs/agent-lens/commit/2c0e7f3a48ad6cd4b2fd7266b1414dd1e5524a1e))
* **storage:** speak ZCode's subagent foreign key ([639851e](https://github.com/tzzs/agent-lens/commit/639851e50edd20ade5eadeee033234cbccb4c9b5))
* **storage:** title sessions from the title records their own logs carry ([0e6f49b](https://github.com/tzzs/agent-lens/commit/0e6f49b92870b41af5eb12b95579678b75493bf0))
* **web:** add Beautiful UI primitives and a new app shell ([1e9b7a9](https://github.com/tzzs/agent-lens/commit/1e9b7a977379a340a860f9b082f3523cdccb03ac))
* **web:** add the Svelte dashboard for sessions, timelines and capabilities ([f743c5f](https://github.com/tzzs/agent-lens/commit/f743c5feb4de0db9a1e780b782c9da883b4f50e1))
* **web:** add the waterfall and chart-shaping helpers ([55b3ad0](https://github.com/tzzs/agent-lens/commit/55b3ad0e62dec0e5bb5c672905cdebe7a1bcfb87))
* **web:** adopt Beautiful UI design tokens, bundled fonts and light/dark themes ([2ad7f25](https://github.com/tzzs/agent-lens/commit/2ad7f25cdac62c5fed05152129ef747785250969))
* **web:** make the charts survive real data and answer hover ([8ec9a3c](https://github.com/tzzs/agent-lens/commit/8ec9a3c65b7fa7ad68f33cae1fed3a8071b8fff2))
* **web:** mark a model whose price is not the vendor list price ([62ca4d8](https://github.com/tzzs/agent-lens/commit/62ca4d825f94becb56e2baffe3607e68f95e39aa))
* **web:** put every dashboard string behind the message catalog ([2804c55](https://github.com/tzzs/agent-lens/commit/2804c554adfd6864c355db19a1e755386439d896))
* **web:** virtualize the session waterfall behind a side inspector ([50a42d8](https://github.com/tzzs/agent-lens/commit/50a42d8284de6549396d4aab05a68195c8033e95))


### Bug Fixes

* **adapter-opencode:** never attach to a WAL store, even one with live sidecars ([c50e91a](https://github.com/tzzs/agent-lens/commit/c50e91ad0ab2f63a0127245eeb4498badb6fc63f))
* **adapter-opencode:** parse through the collector's snapshot store path ([77541fc](https://github.com/tzzs/agent-lens/commit/77541fc3d7ae363ac52082fb077b618bc906dd42))
* **adapter-pi:** satisfy strict null checks in the parent-link and capability probes ([c290535](https://github.com/tzzs/agent-lens/commit/c290535ab7722bcc9c167953162fd485c29d2435))
* **ci:** approve esbuild's postinstall where pnpm 11 actually reads it ([03d804c](https://github.com/tzzs/agent-lens/commit/03d804c82cb3d19a8a2f0eb00b5294171627d7ce))
* **ci:** drop $schema from the release-please files it parses strictly ([074cb26](https://github.com/tzzs/agent-lens/commit/074cb2692a640661a854cd2651aede77e375cf34))
* **ci:** let packageManager pin pnpm, which unblocks a workflow that never ran ([7f1ef2b](https://github.com/tzzs/agent-lens/commit/7f1ef2b340b7e320acca95f17a67a71017341218))
* **cli:** default the content layer off, as §6 requires ([0f7453a](https://github.com/tzzs/agent-lens/commit/0f7453a3bcdb197184c8780581c1797765819d71))
* **cli:** disclose undated prices and keep zero capability kinds visible ([1bf5d8a](https://github.com/tzzs/agent-lens/commit/1bf5d8a3b988b4e03f2363183323b657fc9994f8))
* **cli:** print the same cost floor the dashboard prints ([ea2c858](https://github.com/tzzs/agent-lens/commit/ea2c858d3c9554425c547906a284f829e89f5cf3))
* **cli:** project titles and attribution on every watch batch ([8260e29](https://github.com/tzzs/agent-lens/commit/8260e295da91b919a0c71b3be4e03aa647e5986a))
* **cli:** record the canonical root behind every project id ([23f3591](https://github.com/tzzs/agent-lens/commit/23f3591204013bfca9012a4849a23512b65c6e96))
* **cli:** resolve session project labels through the shared helper ([3eeddd8](https://github.com/tzzs/agent-lens/commit/3eeddd8b737fe98f6e2783bd41bf80d3d7fcf949))
* **cli:** scope capability pages to their own kind and surface skipped stores ([287fb18](https://github.com/tzzs/agent-lens/commit/287fb18bbe5946d6f02fb0855e08a5aa1dc69ce2))
* **collector:** refuse to open a third-party SQLite store in WAL mode ([03e9c82](https://github.com/tzzs/agent-lens/commit/03e9c82eb50fd0009278f63fea8180d38e170134))
* **collector:** report a first ingest as an append, not as a version drift ([8bc2aad](https://github.com/tzzs/agent-lens/commit/8bc2aaddfa47f0bd5d0f813612a2fd46df1d6d5b))
* **collector:** report refused sources instead of aborting the scan ([b47a905](https://github.com/tzzs/agent-lens/commit/b47a9053eea2475d168ebf2f76b914ed13dbab7e))
* **deps:** re-resolve lockfile after collector moved to devDependencies ([973e7d3](https://github.com/tzzs/agent-lens/commit/973e7d360ff71323938ae8e2737f44323c23e4e0))
* **event-model:** label the unattributed project with a word, not its hash ([6557ad0](https://github.com/tzzs/agent-lens/commit/6557ad0a9229e2a89585a3d2bc3e359f13303e3d))
* **export:** make --limit bind, and say what it cut ([4b00e35](https://github.com/tzzs/agent-lens/commit/4b00e35198578d43a85d3de09b6da2aaa26b6192))
* **export:** ship the canonical event order, not a hand-written copy ([f3e8366](https://github.com/tzzs/agent-lens/commit/f3e83666cc93bd0b1fc448e6bef2665477cfff82))
* **models:** count a model as one gap however many tiers it arrives under ([a0eb026](https://github.com/tzzs/agent-lens/commit/a0eb0269e771e9d465d9dd7973755f2844005fe8))
* **pricing:** a fetched price snapshot still prices history ([ff0b87c](https://github.com/tzzs/agent-lens/commit/ff0b87c05aaab4b640e34a38c3b68009c88ab6c9))
* **pricing:** cut the tier suffix without a regex either ([bc86011](https://github.com/tzzs/agent-lens/commit/bc860117a10e2dd5c4fb588110668c5fd8753716))
* **pricing:** one gap test and one billing fold for both surfaces ([7194f83](https://github.com/tzzs/agent-lens/commit/7194f8374a81aead96f2a364f57dd224c9bdfbc7))
* **pricing:** point the snapshot URL at the right LiteLLM org ([c2304e8](https://github.com/tzzs/agent-lens/commit/c2304e833fb8773e611dc20489b6f8e99cac0d72))
* **pricing:** price a local model's tokens and let users declare billing modes ([539a533](https://github.com/tzzs/agent-lens/commit/539a5336ec7b233aab18b763bd27401186e0b27e))
* **pricing:** strip name brackets without a quadratic regex pass ([c6ecd1d](https://github.com/tzzs/agent-lens/commit/c6ecd1de227573d1df7d28709d2bd5ef111ce9ee))
* **query:** a NULL fused cost still leaves the reported money as a floor ([7273d7f](https://github.com/tzzs/agent-lens/commit/7273d7f838a458d6f646374d1c53d0a1d6a9410d))
* **query:** fold the priced half of a window a gap NULLs ([13faa75](https://github.com/tzzs/agent-lens/commit/13faa75eee9390f0b5c7d3a601144a8bc59f9d23))
* **query:** state retroactive pricing wherever a number is explained ([f5667ea](https://github.com/tzzs/agent-lens/commit/f5667eac7ac9b7691d273b088745ce0451dcc844))
* **server:** decide the host split once, so both surfaces raise the same alarm ([31a10fc](https://github.com/tzzs/agent-lens/commit/31a10fc96f6e41962579f7e8b54f31f52566aa15))
* **server:** derive config paths from the real dbPath, redact only on display ([e1fb68f](https://github.com/tzzs/agent-lens/commit/e1fb68fddb875c160779d4c934f5c2ccfd0c5388))
* **server:** let a gapped window fall back to its priced half ([1571aac](https://github.com/tzzs/agent-lens/commit/1571aac33776045459f0e44627f489bf4d0212c9))
* **server:** let the CLI's adapter set drive the web Doctor ([05e4e61](https://github.com/tzzs/agent-lens/commit/05e4e61c1bd63456b5faca464c584d18ef117eda))
* **server:** make the served doctor fold per agent and reach §11's depth ([8ab1a89](https://github.com/tzzs/agent-lens/commit/8ab1a897c2d85b0c1b0da8017bb18517d33808b8))
* **server:** paint the home directory out of event metadata before the wire ([cffd3a9](https://github.com/tzzs/agent-lens/commit/cffd3a99752ccae701284ecb2850098d78d9f118))
* **server:** price and bill the same table the CLI does (§8, §14) ([42769bd](https://github.com/tzzs/agent-lens/commit/42769bd2dcfb9befaa914bcbd4983aa376cd0088))
* **server:** price model rows from the same key as the unpriced list ([bbe3146](https://github.com/tzzs/agent-lens/commit/bbe31464071714337a2659efae00d9bd552a1e0b))
* **server:** price model rows from the same key as the unpriced list ([a9feb22](https://github.com/tzzs/agent-lens/commit/a9feb22cd252211aaef4d666d7eca428e83da91a))
* **server:** say the two coverage facts in one place, each with its own population ([556e5e7](https://github.com/tzzs/agent-lens/commit/556e5e7b51f4f99b0595d4f1ea6c252c7731b860))
* **server:** stop startServer from dropping injected deps ([f188ed4](https://github.com/tzzs/agent-lens/commit/f188ed4272cf195860fbcc2f6c059d75fd099b41))
* **storage:** give a session's events one canonical order ([61479e5](https://github.com/tzzs/agent-lens/commit/61479e563975598fe74ffadf979f6401b2e4d253))
* **storage:** let the record that names a project own the session ([048aaac](https://github.com/tzzs/agent-lens/commit/048aaacd62f13a06dae7b05a16c1bd9e44768cd9))
* **storage:** load session events with the model they point at ([f50fbbf](https://github.com/tzzs/agent-lens/commit/f50fbbf2b33332fccb59a86d911f5b36c2534945))
* **storage:** map a NULL cost_source to absent rather than null ([4b29855](https://github.com/tzzs/agent-lens/commit/4b298559e5e80d422253ffae8600549b283aafb5))
* **storage:** recompute session spans from stored events instead of only widening them ([92fb359](https://github.com/tzzs/agent-lens/commit/92fb359576ce6b2b2b36788fe3b3836f23a53444))
* **storage:** sessions read their own project and title instead of the first row ([064b702](https://github.com/tzzs/agent-lens/commit/064b7024390db463ebee21ff34e3b34a55c2385c))
* **web:** an unpriced day is a gap in the cost trend, not $0 ([a1cfcb5](https://github.com/tzzs/agent-lens/commit/a1cfcb51c3b4174109f5f320733fff9be9b71f3f))
* **web:** make a scrolling table say so, and stop the header hiding its filters ([17f61f0](https://github.com/tzzs/agent-lens/commit/17f61f01d89aef2ce54e018b37105d75e1f134ab))
* **web:** name the session time metric for what it measures ([4140635](https://github.com/tzzs/agent-lens/commit/414063549c64538a598770d968200e1933aede13))
* **web:** read the provenance marks through the language store ([c63d4d0](https://github.com/tzzs/agent-lens/commit/c63d4d03887511f2a783b02f71fe6ced9d8c453f))
* **web:** run the loader body untracked ([3d52560](https://github.com/tzzs/agent-lens/commit/3d52560f23cc5352bd6101fd3af30670a5e49155))
* **web:** scope capability-dimension queries to their own kind ([c2265db](https://github.com/tzzs/agent-lens/commit/c2265db354a62aaadef2e4fcbbddd1663c921748))
* **web:** state the scroll-region a11y attributes as one decision ([b03c537](https://github.com/tzzs/agent-lens/commit/b03c537434d18a744435f7ebdb5865ced14a61c4))
* **web:** stop blaming a missing link for a parent outside the session ([3b1cd33](https://github.com/tzzs/agent-lens/commit/3b1cd33c3439a37029605e1cbc7227f0beab462d))
* **web:** stop four pages crashing and requests piling up under live ticks ([9daed03](https://github.com/tzzs/agent-lens/commit/9daed03fe863e877daff459cda53a2bdb6e85ada))
* **web:** stop naming agents in the reported-cost tooltip ([7da804a](https://github.com/tzzs/agent-lens/commit/7da804a82423a71f29e8a98167c762262674ad75))
* **web:** unclip tooltips, close the drawer on Escape, let wide tables scroll ([387938b](https://github.com/tzzs/agent-lens/commit/387938bb0a19c47b27b187567606b6729d11742e))


### Performance Improvements

* **cli:** give the terminal the fold scope the server always had ([4e53b1b](https://github.com/tzzs/agent-lens/commit/4e53b1bb31418e03ec94a2a960568e94589a35cd))
* make the dashboard API scale to a real-size database ([0100968](https://github.com/tzzs/agent-lens/commit/0100968017127c653671153ceceb5a3f3d576b87))
* **query:** fold the stage-1 cube once per request instead of once per statement ([26e607a](https://github.com/tzzs/agent-lens/commit/26e607a4d0daa026365ecf9674ed47d127f5d32e))
* **query:** let row-only callers skip the grand-total fold ([b72ffe3](https://github.com/tzzs/agent-lens/commit/b72ffe35396b033b22a1a70c98deb8d85e3ca97e))
* **query:** one bucket read per call, not one per cost-asking reader ([547b191](https://github.com/tzzs/agent-lens/commit/547b191731db754ea98db6d0115cb9f4d887b7dd))
* **query:** one bucket read serves both cost halves ([1293653](https://github.com/tzzs/agent-lens/commit/1293653ba5c0cbd6c736b5427a907efbfda615c7))
* **query:** price one bucket read per call, not one per grain ([4775a0b](https://github.com/tzzs/agent-lens/commit/4775a0b32f8aa0d9f4cc011a433c20457aa6b26f))
* **query:** serve the cube's stage 1 from a persisted fold table ([d5e8933](https://github.com/tzzs/agent-lens/commit/d5e8933df854b9b537da8af097cad6dce30d90d5))
* **server:** give each request one fold cache and one clock, and page the session timeline ([5e1dc8b](https://github.com/tzzs/agent-lens/commit/5e1dc8b934ea92fde116e5b9555d604bfe37fb29))
* **server:** poll the event stream's edges once for all connections ([4f99898](https://github.com/tzzs/agent-lens/commit/4f998983fa22f1bf5bc2e3654ec4c1044e2b7af2))
* **server:** stop paying for a cost block the Projects page never reads ([dd5161e](https://github.com/tzzs/agent-lens/commit/dd5161e4e81fa9a00c82e82e01f61014d5f152e8))
* **storage:** find the fold's members through two index lookups ([38f412e](https://github.com/tzzs/agent-lens/commit/38f412eb7c42b2a524552bfcc36c17ed593b3a77))
* **storage:** index the project cwd grouping, and record the index that did not earn one ([17ca884](https://github.com/tzzs/agent-lens/commit/17ca88419902b12339bc5ae0dfa800b78c1512fc))
* **storage:** index the title records the projection hunts through the store ([592b6a1](https://github.com/tzzs/agent-lens/commit/592b6a19a370945c51034324ee40cced1c4e8f9e))
* **storage:** widen the read cache for the analysis folds ([ba008af](https://github.com/tzzs/agent-lens/commit/ba008afe7c4eb71b8545b0b6f829610951b7c9ab))
* **web:** load the waterfall without payload text and fetch it when a row opens ([1c87bfd](https://github.com/tzzs/agent-lens/commit/1c87bfddf8933cbaca685f140ab0522fc398f391))
