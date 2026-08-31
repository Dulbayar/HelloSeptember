<script lang="ts">
	import { enhance } from '$app/forms';
	import { gsap } from 'gsap';

	interface DirectoryEntry {
		empid: string;
		empfname: string;
		emplname: string;
		depname: string;
		positionname: string;
	}

	let { form } = $props();

	let query = $state('');
	let results = $state<DirectoryEntry[]>([]);
	let searching = $state(false);
	let selected = $state<DirectoryEntry | null>(null);
	let sending = $state(false);
	let messageBody = $state('');
	let senderName = $state('');
	let toast = $state('');

	let letterCardEl: HTMLElement;
	let envelopeEl: HTMLElement;
	let flapEl: HTMLElement;
	let sealEl: HTMLElement;

	let debounceTimer: ReturnType<typeof setTimeout>;
	let toastTimer: ReturnType<typeof setTimeout>;

	let showDropdown = $derived(query.trim().length >= 2);

	$effect(() => {
		const q = query;
		clearTimeout(debounceTimer);

		if (q.trim().length < 2) {
			results = [];
			searching = false;
			return;
		}

		searching = true;
		debounceTimer = setTimeout(async () => {
			const res = await fetch(`/api/employees?q=${encodeURIComponent(q)}`);
			results = await res.json();
			searching = false;
		}, 250);

		return () => clearTimeout(debounceTimer);
	});

	function selectPerson(person: DirectoryEntry) {
		selected = person;
		messageBody = '';
		senderName = '';
		// Clear the search so the dropdown closes and the box is ready for a
		// different recipient without disturbing the letter below it.
		query = '';
		results = [];
	}

	function cancelSelection() {
		selected = null;
		messageBody = '';
		senderName = '';
	}

	function showToast(message: string) {
		clearTimeout(toastTimer);
		toast = message;
		toastTimer = setTimeout(() => (toast = ''), 4000);
	}

	// Folds the letter into the envelope, seals it, then sends it flying off
	// the page — replaces a plain "sent" toast with something that reads as
	// an actual piece of mail being dispatched.
	function playSendAnimation(): Promise<void> {
		return new Promise((resolve) => {
			const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			if (reduceMotion || !letterCardEl || !envelopeEl || !flapEl || !sealEl) {
				resolve();
				return;
			}

			gsap.set(flapEl, { rotateX: -155, transformPerspective: 800 });
			gsap.set(sealEl, { opacity: 0, scale: 0.3 });
			gsap.set(envelopeEl, { opacity: 0, scale: 0.98, x: 0, y: 0, skewX: 0, transformOrigin: '50% 50%' });

			const tl = gsap.timeline({
				onComplete: () => {
					gsap.set(envelopeEl, { opacity: 0 });
					gsap.set(letterCardEl, { clearProps: 'all' });
					resolve();
				}
			});

			tl.to(envelopeEl, { opacity: 1, scale: 1, duration: 0.25, ease: 'power2.out' })
				.to(letterCardEl, { scale: 0.85, y: 14, opacity: 0, duration: 0.35, ease: 'power2.in' }, '<')
				.to(flapEl, { rotateX: 0, duration: 0.45, ease: 'power3.inOut' }, '-=0.1')
				.to(sealEl, { opacity: 1, scale: 1, duration: 0.3, ease: 'back.out(2)' }, '-=0.1')
				.to(
					envelopeEl,
					{
						// skewX shears the top and bottom edges apart by different
						// amounts, so as the envelope drifts right the top and
						// bottom visually lag/lead each other — a decaying wobble
						// rather than a rigid rotation.
						keyframes: [
							{ x: 45, y: -12, skewX: 12, scale: 0.92, duration: 0.16, ease: 'sine.inOut' },
							{ x: 120, y: -22, skewX: -16, scale: 0.8, duration: 0.18, ease: 'sine.inOut' },
							{ x: 220, y: -30, skewX: 10, scale: 0.66, duration: 0.18, ease: 'sine.inOut' },
							{ x: 340, y: -34, skewX: -4, scale: 0.5, opacity: 0, duration: 0.2, ease: 'power1.in' }
						]
					},
					'+=0.25'
				);
		});
	}

	function shortName(person: DirectoryEntry) {
		const initial = person.emplname.trim().charAt(0);
		return initial ? `${person.empfname} ${initial}.` : person.empfname;
	}
</script>

<svelte:head>
	<title>Нэрээ нуун мессеж илгээх</title>
</svelte:head>

<main>
	<div class="page">
		<header>
			<p class="eyebrow">Intermed IUHW</p>
			<h1>Нэрээ нуун мессеж илгээх</h1>
			<p class="subtitle">Нэр, алба хэлтэс, албан тушаалаар хайна уу.</p>
		</header>

		{#if toast}
			<div class="toast">{toast}</div>
		{/if}

		<div class="search-wrap">
			<input
				class="search-input"
				type="text"
				placeholder="Нэр, алба хэлтэс, албан тушаалаар хайх…"
				bind:value={query}
				autocomplete="off"
			/>

			{#if showDropdown}
				<div class="dropdown">
					{#if searching}
						<p class="hint">Хайж байна…</p>
					{:else if results.length === 0}
						<p class="hint">Тохирох илэрц олдсонгүй.</p>
					{:else}
						<ul class="results">
							{#each results as person (person.empid)}
								<li>
									<button type="button" onclick={() => selectPerson(person)}>
										<span class="name">{shortName(person)}</span>
										<span class="meta">{person.positionname} · {person.depname}</span>
									</button>
								</li>
							{/each}
						</ul>
					{/if}
				</div>
			{/if}
		</div>

		<div class="letter-stage">
			<section class="card letter" class:inactive={!selected} bind:this={letterCardEl}>
				{#if selected && !sending}
					<button type="button" class="close" aria-label="Цуцлах" onclick={cancelSelection}>
						&times;
					</button>
				{/if}

				<p class="letter-meta">
					{selected ? `${selected.positionname} · ${selected.depname}` : 'Дээрээс хайж, хүлээн авагчаа сонгоно уу'}
				</p>
				<p class="salutation">Хүндэт {selected ? shortName(selected) : '…'},</p>

				<form
				method="POST"
				action="?/send"
				use:enhance={() => {
					const recipient = selected;
					sending = true;
					return async ({ result, update }) => {
						if (result.type === 'success') {
							await playSendAnimation();
							sending = false;
							if (recipient) {
								showToast(`Таны мессежийг ${shortName(recipient)}-д нэрээ нуун илгээлээ.`);
							}
							selected = null;
							messageBody = '';
							senderName = '';
						} else {
							sending = false;
							await update();
						}
					};
				}}
			>
				<input type="hidden" name="empid" value={selected?.empid ?? ''} />
				<input type="text" name="website" tabindex="-1" autocomplete="off" class="honeypot" />

				<textarea
					name="body"
					placeholder={selected ? 'Мессежээ бичнэ үү…' : 'Дээрээс хэн нэгнийг сонгоод бичнэ үү'}
					maxlength="2000"
					rows="8"
					bind:value={messageBody}
					disabled={!selected}
					required
				></textarea>

				<div class="signoff-row">
					<span class="dash">—</span>
					<input
						type="text"
						name="senderName"
						class="signoff-input"
						placeholder="Нэргүй"
						maxlength="100"
						bind:value={senderName}
						disabled={!selected}
					/>
				</div>

				{#if form?.message}
					<p class="error">{form.message}</p>
				{/if}

				<div class="send-row">
					<button type="submit" disabled={!selected || sending || messageBody.trim().length === 0}>
						{sending ? 'Илгээж байна…' : 'Илгээх'}
					</button>
				</div>
			</form>
		</section>

		<div class="envelope" bind:this={envelopeEl} aria-hidden="true">
			<div class="envelope-body"></div>
			<div class="envelope-flap" bind:this={flapEl}></div>
			<div class="envelope-seal" bind:this={sealEl}>&check;</div>
		</div>
		</div>
	</div>
</main>

<style>
	:global(:root) {
		--primary: #009194;
		--primary-dark: #007577;
		--primary-light: #e0f5f5;

		--ink: #0f172a;
		--ink-soft: #64748b;
		--ink-muted: #94a3b8;

		--panel: #ffffff;
		--surface: #f1f5f9;
		--edge: #e2e8f0;
		--edge-soft: #f8fafc;

		--paper: #fffdf7;
		--paper-edge: #ece6d6;

		--shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.06);
		--shadow-md: 0 2px 8px rgba(0, 0, 0, 0.08);

		--danger: #dc2626;
	}

	:global(body) {
		margin: 0;
		min-height: 100vh;
		background: var(--surface);
		color: var(--ink);
		font-family: 'Inter', 'Segoe UI', system-ui, sans-serif;
		line-height: 1.4;
	}

	main {
		display: flex;
		justify-content: center;
		padding: 3rem 1rem;
	}

	.page {
		width: 100%;
		max-width: 34rem;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	header {
		margin-bottom: 0.25rem;
	}

	.eyebrow {
		font-size: 0.72rem;
		font-weight: 700;
		text-transform: uppercase;
		letter-spacing: 0.1em;
		color: var(--ink-muted);
		margin: 0 0 0.4rem;
	}

	h1 {
		font-size: clamp(1.5rem, 4vw, 1.85rem);
		font-weight: 800;
		line-height: 1.15;
		letter-spacing: -0.02em;
		color: var(--ink);
		margin: 0;
	}

	.subtitle {
		margin: 0.4rem 0 0;
		font-size: 0.88rem;
		color: var(--ink-soft);
	}

	.toast {
		font-size: 0.85rem;
		font-weight: 500;
		padding: 0.75rem 1rem;
		border-radius: 0.65rem;
		background: var(--primary-light);
		border: 1px solid color-mix(in srgb, var(--primary) 35%, transparent);
		color: var(--primary-dark);
	}

	.card {
		background: var(--panel);
		border: 1px solid var(--edge);
		border-radius: 0.75rem;
		padding: 1.1rem;
		box-shadow: var(--shadow-sm);
		transition: opacity 180ms ease;
	}

	.search-wrap {
		position: relative;
	}

	input[type='text'],
	textarea {
		width: 100%;
		box-sizing: border-box;
		padding: 0.7rem 0.85rem;
		font-size: 0.95rem;
		font-family: inherit;
		border: 1px solid var(--edge);
		border-radius: 0.55rem;
		background: var(--surface);
		color: var(--ink);
		outline: none;
		transition: border-color 150ms ease, background 150ms ease;
	}

	input[type='text']:focus,
	textarea:focus {
		border-color: var(--primary);
		background: var(--panel);
	}

	input.search-input {
		background: var(--panel);
		box-shadow: var(--shadow-sm);
		font-size: 1rem;
		padding: 0.85rem 1rem;
	}

	input::placeholder,
	textarea::placeholder {
		color: var(--ink-muted);
	}

	.honeypot {
		position: absolute;
		left: -9999px;
		width: 1px;
		height: 1px;
		opacity: 0;
	}

	.dropdown {
		position: absolute;
		top: calc(100% + 0.5rem);
		left: 0;
		right: 0;
		z-index: 20;
		background: var(--panel);
		border: 1px solid var(--edge);
		border-radius: 0.75rem;
		box-shadow: var(--shadow-md);
		max-height: 22rem;
		overflow-y: auto;
	}

	.dropdown .hint {
		margin: 0;
		padding: 0.85rem 1rem;
		font-size: 0.82rem;
		color: var(--ink-muted);
	}

	.results {
		list-style: none;
		margin: 0;
		padding: 0;
	}

	.results li + li {
		border-top: 1px solid var(--edge);
	}

	.results button {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		width: 100%;
		text-align: left;
		padding: 0.7rem 0.85rem;
		background: var(--panel);
		border: none;
		border-left: 3px solid transparent;
		cursor: pointer;
		font: inherit;
		transition: background 120ms ease, border-color 120ms ease;
	}

	.results button:first-child {
		border-top-left-radius: 0.75rem;
		border-top-right-radius: 0.75rem;
	}

	.results button:last-child {
		border-bottom-left-radius: 0.75rem;
		border-bottom-right-radius: 0.75rem;
	}

	.results button:hover {
		background: var(--edge-soft);
	}

	.name {
		font-weight: 600;
		color: var(--ink);
		font-size: 0.92rem;
	}

	.meta {
		color: var(--ink-muted);
		font-size: 0.78rem;
	}

	.letter-stage {
		position: relative;
	}

	.letter {
		position: relative;
		background: var(--paper);
		border-color: var(--paper-edge);
		border-top: 3px solid var(--primary);
		border-radius: 0.4rem;
		box-shadow: var(--shadow-md);
		padding: 1.75rem 1.75rem 1.5rem;
		transition: opacity 180ms ease, box-shadow 180ms ease;
	}

	.envelope {
		position: absolute;
		inset: 0;
		opacity: 0;
		pointer-events: none;
		perspective: 900px;
		z-index: 5;
	}

	.envelope-body {
		position: absolute;
		inset: 0;
		background: var(--paper);
		border: 1px solid var(--paper-edge);
		border-top: 3px solid var(--primary);
		border-radius: 0.4rem;
		box-shadow: var(--shadow-md);
		overflow: hidden;
	}

	.envelope-flap {
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		height: 58%;
		background: linear-gradient(135deg, var(--primary), var(--primary-dark));
		clip-path: polygon(0 0, 100% 0, 50% 100%);
		transform-origin: 50% 0%;
		border-top-left-radius: 0.35rem;
		border-top-right-radius: 0.35rem;
	}

	.envelope-seal {
		position: absolute;
		top: calc(58% - 1rem);
		left: calc(50% - 1rem);
		width: 2rem;
		height: 2rem;
		border-radius: 999px;
		background: var(--panel);
		color: var(--primary-dark);
		display: flex;
		align-items: center;
		justify-content: center;
		font-weight: 800;
		font-size: 1.05rem;
		box-shadow: var(--shadow-sm);
		opacity: 0;
	}

	.letter.inactive {
		opacity: 0.5;
		box-shadow: var(--shadow-sm);
	}

	.close {
		position: absolute;
		top: 0.6rem;
		right: 0.6rem;
		width: 1.75rem;
		height: 1.75rem;
		display: flex;
		align-items: center;
		justify-content: center;
		border: none;
		background: transparent;
		border-radius: 999px;
		color: var(--ink-muted);
		font-size: 1.2rem;
		line-height: 1;
		cursor: pointer;
		transition: background 120ms ease, color 120ms ease;
	}

	.close:hover {
		background: rgba(0, 0, 0, 0.05);
		color: var(--ink);
	}

	.letter-meta {
		margin: 0;
		font-size: 0.78rem;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		color: var(--ink-muted);
	}

	.salutation {
		margin: 0.9rem 0 1.1rem;
		font-family: 'Georgia', 'Times New Roman', serif;
		font-size: 1.3rem;
		font-style: italic;
		color: var(--ink);
	}

	form {
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
	}

	.letter textarea {
		background: transparent;
		border: none;
		border-radius: 0;
		padding: 0;
		font-family: 'Georgia', 'Times New Roman', serif;
		font-size: 1.05rem;
		line-height: 1.7;
		resize: vertical;
	}

	.letter textarea:focus {
		background: transparent;
	}

	.signoff-row {
		display: flex;
		align-items: baseline;
		gap: 0.4rem;
		margin: -0.3rem 0 0;
	}

	.dash {
		font-family: 'Georgia', 'Times New Roman', serif;
		font-style: italic;
		font-size: 0.95rem;
		color: var(--ink-muted);
	}

	.signoff-input {
		flex: 1;
		max-width: 14rem;
		border: none;
		border-bottom: 1px solid var(--paper-edge);
		background: transparent;
		border-radius: 0;
		padding: 0.1rem 0.2rem;
		font-family: 'Georgia', 'Times New Roman', serif;
		font-style: italic;
		font-size: 0.95rem;
	}

	.signoff-input:focus {
		background: transparent;
		border-bottom-color: var(--primary);
	}

	.signoff-input:disabled {
		cursor: default;
	}

	.send-row {
		display: flex;
		justify-content: flex-end;
	}

	button[type='submit'] {
		padding: 0.65rem 1.4rem;
		background: var(--primary);
		color: #fff;
		border: none;
		border-radius: 0.55rem;
		font-family: 'Inter', 'Segoe UI', system-ui, sans-serif;
		font-size: 0.9rem;
		font-weight: 700;
		cursor: pointer;
		transition: background 150ms ease;
	}

	button[type='submit']:hover:not(:disabled) {
		background: var(--primary-dark);
	}

	button[type='submit']:disabled {
		opacity: 0.5;
		cursor: default;
	}

	.error {
		margin: 0;
		font-size: 0.85rem;
		font-weight: 500;
		color: var(--danger);
	}
</style>
