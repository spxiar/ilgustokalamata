(function () {
  'use strict';

  var EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function createFeedbackBox(className, text) {
    var box = document.createElement('div');
    box.className = className;
    box.setAttribute('role', className.indexOf('error') !== -1 ? 'alert' : 'status');
    var p = document.createElement('p');
    p.textContent = text;
    box.appendChild(p);
    return box;
  }

  function clearFeedback(form) {
    var existing = form.parentNode.querySelectorAll(
      '.wpforms-cf-feedback, .wpforms-confirmation-container-full',
    );
    for (var i = 0; i < existing.length; i += 1) {
      existing[i].remove();
    }
  }

  function showError(form, message) {
    clearFeedback(form);
    var box = createFeedbackBox('wpforms-error-container wpforms-cf-feedback', message);
    box.style.marginTop = '12px';
    box.style.padding = '12px 16px';
    box.style.border = '1px solid #d63638';
    box.style.backgroundColor = '#fcf0f1';
    box.style.color = '#8a1f11';
    box.style.borderRadius = '4px';
    form.insertBefore(box, form.querySelector('.wpforms-submit-container'));
  }

  function showSuccess(form, message) {
    clearFeedback(form);
    var box = createFeedbackBox('wpforms-confirmation-container-full wpforms-cf-feedback', message);
    box.style.marginTop = '16px';
    box.style.padding = '16px 20px';
    box.style.border = '1px solid #b4d39b';
    box.style.backgroundColor = '#e0ffc7';
    box.style.color = '#1e3a1e';
    box.style.borderRadius = '4px';
    form.parentNode.insertBefore(box, form.nextSibling);
  }

  function initContactForm() {
    var form = document.getElementById('wpforms-form-21');
    if (!form) return;

    var nameInput = document.getElementById('wpforms-21-field_8');
    var emailInput = document.getElementById('wpforms-21-field_7');
    var phoneInput = document.getElementById('wpforms-21-field_9');
    var messageInput = document.getElementById('wpforms-21-field_10');
    var honeypotInput = document.getElementById('wpforms-21-field_1');
    var submitBtn = document.getElementById('wpforms-submit-21');
    var spinner = form.querySelector('.wpforms-submit-spinner');

    var defaultLabel = submitBtn ? submitBtn.getAttribute('data-submit-text') || submitBtn.textContent : 'Αποστολή';
    var sendingLabel = submitBtn ? submitBtn.getAttribute('data-alt-text') || 'Αποστολή...' : 'Αποστολή...';

    form.addEventListener('submit', function (event) {
      event.preventDefault();

      var name = nameInput ? nameInput.value.trim() : '';
      var email = emailInput ? emailInput.value.trim() : '';
      var phone = phoneInput ? phoneInput.value.trim() : '';
      var message = messageInput ? messageInput.value.trim() : '';
      var website = honeypotInput ? honeypotInput.value.trim() : '';

      if (!name) {
        showError(form, 'Παρακαλούμε συμπληρώστε το όνομά σας.');
        if (nameInput) nameInput.focus();
        return;
      }
      if (!EMAIL_PATTERN.test(email)) {
        showError(form, 'Παρακαλούμε συμπληρώστε ένα έγκυρο email.');
        if (emailInput) emailInput.focus();
        return;
      }
      if (!phone) {
        showError(form, 'Παρακαλούμε συμπληρώστε το τηλέφωνό σας.');
        if (phoneInput) phoneInput.focus();
        return;
      }
      if (message.length < 3) {
        showError(form, 'Παρακαλούμε γράψτε το μήνυμά σας.');
        if (messageInput) messageInput.focus();
        return;
      }

      clearFeedback(form);
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = sendingLabel;
      }
      if (spinner) {
        spinner.style.display = 'inline-block';
      }

      fetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          name: name,
          email: email,
          phone: phone,
          message: message,
          website: website,
        }),
      })
        .then(function (response) {
          var contentType = response.headers.get('content-type') || '';
          if (contentType.indexOf('application/json') !== -1) {
            return response.json().then(function (data) {
              return { ok: response.ok && Boolean(data && data.ok), data: data };
            });
          }
          return { ok: false, data: null };
        })
        .then(function (result) {
          if (!result.ok) {
            var errMsg =
              (result.data && result.data.error) ||
              'Δεν ήταν δυνατή η αποστολή του μηνύματος. Καλέστε μας στο 6944574302.';
            showError(form, errMsg);
            return;
          }

          form.reset();
          if (result.data && result.data.mode === 'preview') {
            showSuccess(
              form,
              'Ευχαριστούμε για το μήνυμά σας! (Λειτουργία προεπισκόπησης — στο Cloudflare Pages θα παραδίδεται απευθείας στο Gmail σας.)',
            );
          } else {
            showSuccess(
              form,
              'Ευχαριστούμε που επικοινωνήσατε μαζί μας! Θα σας απαντήσουμε το συντομότερο δυνατό.',
            );
          }
        })
        .catch(function () {
          showError(
            form,
            'Προέκυψε σφάλμα κατά την αποστολή. Παρακαλούμε δοκιμάστε ξανά ή καλέστε μας στο 6944574302.',
          );
        })
        .finally(function () {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = defaultLabel;
          }
          if (spinner) {
            spinner.style.display = 'none';
          }
        });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initContactForm);
  } else {
    initContactForm();
  }
})();
