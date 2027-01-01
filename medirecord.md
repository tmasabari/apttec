---
layout: default
title: MediRecord
permalink: /medirecord/
description: Private, offline-first medical document organizer for Android. Organize prescriptions, lab reports and medical histories on your device.
---

<style>
.mr-page { --mr-ink:#142a32; --mr-muted:#52666b; --mr-teal:#066964; --mr-mint:#dff5ee; --mr-line:#dce8e5; color:var(--mr-ink); }
.mr-page .mr-hero { background:linear-gradient(135deg,#102d35 0%,#124d4e 58%,#0f6861 100%); color:#fff; border-radius:24px; padding:clamp(28px,6vw,64px); margin:18px 0 34px; position:relative; overflow:hidden; }
.mr-page .mr-hero:after { content:""; position:absolute; width:280px;height:280px;border:1px solid rgba(255,255,255,.16);border-radius:50%;right:-90px;top:-100px;box-shadow:0 0 0 34px rgba(255,255,255,.04),0 0 0 70px rgba(255,255,255,.03);pointer-events:none; }
.mr-page .mr-eyebrow { text-transform:uppercase;letter-spacing:.14em;font-size:.75rem;font-weight:700;color:#a8eee0; }
.mr-page .mr-hero h1 { color:#fff; font-size:clamp(2.1rem,6vw,3.6rem);line-height:1.06;letter-spacing:-.04em;margin:.65rem 0 1rem; }
.mr-page .mr-hero p { color:#e1f3ef;font-size:1.12rem;max-width:660px;margin-bottom:0; }
.mr-page .mr-actions { display:flex;flex-wrap:wrap;gap:12px;margin-top:26px; }
.mr-page .mr-button { display:inline-block;padding:12px 18px;border-radius:999px;background:#fff;color:#12363a!important;font-weight:700;text-decoration:none; }
.mr-page .mr-button.alt { background:transparent;color:#fff!important;border:1px solid rgba(255,255,255,.65); }
.mr-page .mr-button:hover { background:#e8f6f2; }
.mr-page .mr-button.alt:hover { background:rgba(255,255,255,.12); }
.mr-page a:focus-visible { outline:3px solid var(--mr-teal);outline-offset:3px;border-radius:4px; }
.mr-page .mr-hero a:focus-visible,.mr-page .mr-final a:focus-visible { outline:3px solid #a8eee0;outline-offset:3px; }
.mr-page .mr-proof { list-style:none;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;margin:0 0 42px; }
.mr-page .mr-proof li,.mr-page .mr-card { border:1px solid var(--mr-line);border-radius:16px;padding:18px;background:#fff; }
.mr-page .mr-proof strong { display:block;font-size:1rem;color:var(--mr-ink); }
.mr-page .mr-proof span { color:var(--mr-muted);font-size:.86rem; }
.mr-page h2 { color:var(--mr-ink);font-size:1.8rem;letter-spacing:-.025em;margin:42px 0 10px; }
.mr-page .mr-lead { color:var(--mr-muted);font-size:1.05rem;max-width:760px; }
.mr-page .mr-grid { display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;margin:22px 0; }
.mr-page .mr-card .mr-icon { width:38px;height:38px;display:grid;place-items:center;background:var(--mr-mint);border-radius:12px;color:var(--mr-teal);font-size:1.2rem;font-weight:800;margin-bottom:12px; }
.mr-page .mr-card h3 { margin:0 0 7px;font-size:1.08rem;color:var(--mr-ink); }
.mr-page .mr-card p { margin:0;color:var(--mr-muted); }
.mr-page .mr-steps { counter-reset:mr;list-style:none;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:22px 0; }
.mr-page .mr-step { border-top:3px solid var(--mr-teal);padding:16px 14px;background:#f5faf8;border-radius:0 0 14px 14px; }
.mr-page .mr-step:before { counter-increment:mr;content:"0" counter(mr);display:block;color:var(--mr-teal);font-weight:800;font-size:.8rem;margin-bottom:10px; }
.mr-page .mr-step h3 { margin:0 0 7px;font-size:1.08rem;color:var(--mr-ink); }
.mr-page .mr-step p { margin:0;color:var(--mr-muted); }
.mr-page .mr-note { background:#f1f8f6;border:1px solid var(--mr-line);border-radius:16px;padding:20px;margin:22px 0;color:var(--mr-muted); }
.mr-page .mr-note strong { color:var(--mr-ink); }
.mr-page .mr-final { background:#102d35;color:#fff;border-radius:20px;padding:clamp(22px,4vw,28px);margin:42px 0 16px; }
.mr-page .mr-final h2 { color:#fff;margin:0 0 8px; }
.mr-page .mr-final p { color:#d6e9e5;margin-bottom:0; }
.mr-page .mr-footer-note { color:var(--mr-muted);font-size:.9rem;margin:0; }
.mr-page a { color:var(--mr-teal); }
@media(max-width:700px) { .mr-page .mr-proof{grid-template-columns:repeat(2,minmax(0,1fr));}.mr-page .mr-grid,.mr-page .mr-steps{grid-template-columns:1fr;} }
@media(max-width:420px) { .mr-page .mr-proof{grid-template-columns:1fr;} }
</style>

<div class="mr-page">
  <section class="mr-hero" aria-labelledby="mr-hero-title">
    <div class="mr-eyebrow">AptTec · Private health records, kept personal</div>
    <h1 id="mr-hero-title">Your medical paperwork.<br>Organized on your device.</h1>
    <p>MediRecord helps you turn prescriptions, lab reports and other medical papers into a searchable personal history — without sending your health documents to a cloud service.</p>
    <div class="mr-actions">
      <a class="mr-button" href="mailto:tamilsabari@gmail.com?subject=MediRecord%20private%20preview">Ask about private access <span aria-hidden="true">↗</span></a>
      <a class="mr-button alt" href="#how-it-works">How it works</a>
    </div>
  </section>

  <ul class="mr-proof" aria-label="Key highlights">
    <li><strong>Offline-first</strong><span>Designed to work on-device</span></li>
    <li><strong>Android-first</strong><span>Built for everyday phones</span></li>
    <li><strong>English + Tamil</strong><span>Printed document extraction</span></li>
    <li><strong>You stay in control</strong><span>Share only when you choose</span></li>
  </ul>

  <section id="features" aria-labelledby="mr-features-title">
    <h2 id="mr-features-title">Less paperwork. More clarity.</h2>
    <p class="mr-lead">Medical information is often scattered across paper prescriptions, test results and discharge summaries. MediRecord brings those documents together into a personal, per-patient record that you can review and find when you need it.</p>

    <div class="mr-grid">
      <article class="mr-card"><div class="mr-icon" aria-hidden="true">▤</div><h3>Capture medical documents</h3><p>Photograph printed prescriptions, lab reports and other medical documents directly from your Android phone.</p></article>
      <article class="mr-card"><div class="mr-icon" aria-hidden="true">文</div><h3>Read English and Tamil print</h3><p>Extract printed text on the device. Review the result and correct details before saving them.</p></article>
      <article class="mr-card"><div class="mr-icon" aria-hidden="true">⌕</div><h3>Build a searchable history</h3><p>Keep records organized by person and find previous documents without searching through paper files.</p></article>
      <article class="mr-card"><div class="mr-icon" aria-hidden="true">↗</div><h3>Share on your terms</h3><p>Keep records private by default. When needed, share explicitly through the Android system share sheet.</p></article>
    </div>
  </section>

  <section id="privacy" aria-labelledby="mr-privacy-title">
    <h2 id="mr-privacy-title">Designed around privacy</h2>
    <p class="mr-lead">Health documents are personal. MediRecord is built around a simple principle: your records should remain under your control.</p>
    <div class="mr-grid">
      <article class="mr-card"><h3>On-device processing</h3><p>Document extraction runs locally. No cloud AI or server-side processing is part of the product design.</p></article>
      <article class="mr-card"><h3>Encrypted local vault</h3><p>Health data is encrypted on the device, with key material protected by Android Keystore. The app locks when it moves out of active use.</p></article>
      <article class="mr-card"><h3>Originals are preserved</h3><p>The source document remains available even when text extraction is incomplete, so you can return to the original.</p></article>
      <article class="mr-card"><h3>No account or telemetry</h3><p>No account is required. There is no backend, cloud synchronization or product telemetry.</p></article>
    </div>
  </section>

  <section id="how-it-works" aria-labelledby="mr-steps-title">
    <h2 id="mr-steps-title">From paper to personal history</h2>
    <ol class="mr-steps">
      <li class="mr-step"><h3>Capture</h3><p>Photograph a medical document using your phone.</p></li>
      <li class="mr-step"><h3>Review</h3><p>Check the locally extracted information and correct anything that needs attention.</p></li>
      <li class="mr-step"><h3>Organize</h3><p>Save it to the right person's history and find it again when needed.</p></li>
    </ol>
  </section>

  <aside class="mr-note" aria-label="Medical disclaimer"><strong>Important:</strong> MediRecord is a document organization and text extraction tool. It does not diagnose conditions, interpret results as medical advice, or recommend treatment. Always rely on a qualified healthcare professional for medical decisions.</aside>

  <section id="hardware" aria-labelledby="mr-hardware-title">
    <h2 id="mr-hardware-title">Built for practical devices</h2>
    <p class="mr-lead">MediRecord is Android-first and designed with everyday hardware in mind, not only high-end phones. Its initial inference path uses single-threaded CPU execution to keep processing local and predictable.</p>
  </section>

  <section class="mr-final" id="access" aria-labelledby="mr-access-title">
    <h2 id="mr-access-title">Interested in MediRecord?</h2>
    <p>The initial Android build is currently in a controlled private distribution stage. There is no public APK download or public release. Contact me to discuss individually authorized preview access.</p>
    <div class="mr-actions">
      <a class="mr-button" href="mailto:tamilsabari@gmail.com?subject=MediRecord%20private%20preview">Contact for private access <span aria-hidden="true">↗</span></a>
      <a class="mr-button alt" href="#privacy">Review privacy design</a>
    </div>
  </section>

  <p class="mr-footer-note">Product status and access may change as the project progresses. MediRecord is an independent project by <a href="{{ '/' | relative_url }}">AptTec</a>. <a href="{{ '/' | relative_url }}">Return to the home page</a>.</p>
</div>
