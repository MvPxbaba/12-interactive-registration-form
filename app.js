'use strict';

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('registration-form');
    const submitBtn = document.getElementById('submit-btn');
    const formStatus = document.getElementById('form-status');

    const addressInput = document.getElementById('address');
    const addressCounter = document.getElementById('address-counter');
    const passwordInput = document.getElementById('password');
    const strengthFill = document.getElementById('strength-fill');
    const strengthText = document.getElementById('strength-text');
    const skillRange = document.getElementById('skill');
    const skillValue = document.getElementById('skill-value');
    const searchInput = document.getElementById('search');

    const skillsGroup = document.getElementById('skills-checkbox-group');
    const selectedSkillsList = document.getElementById('selected-skills-list');
    const selectedSkillsCount = document.getElementById('selected-skills-count');
    const skillsError = document.getElementById('skills-error');

    const tabsRoot = document.querySelector('[data-tabs="registration-info"]');
    const tabList = tabsRoot ? tabsRoot.querySelector('.tab-list') : null;

    const modal = document.getElementById('confirm-modal');
    const modalSummary = document.getElementById('modal-summary');
    const modalConfirmBtn = document.getElementById('modal-confirm-btn');

    const ALLOWED_RESUME_EXTENSIONS = ['.pdf', '.doc', '.docx'];
    const STRENGTH_CLASSES = ['strength-weak', 'strength-medium', 'strength-strong'];

    let statusTimeoutId = null;
    let statusIntervalId = null;
    let lastFocusedElement = null;

    const trackedFields = Array.from(
        form.querySelectorAll('input:not([name="skills"]), select, textarea')
    );

    // --- Helper: Error & Validity UI ---
    function getErrorElement(field) {
        return document.getElementById(`${field.id}-error`);
    }

    function setFieldState(field, errorMessage) {
        const errorEl = getErrorElement(field);
        if (errorEl) {
            errorEl.textContent = errorMessage;
        }

        if (field.type === 'checkbox') {
            return;
        }

        field.classList.toggle('is-invalid', Boolean(errorMessage));
        const showValid = !errorMessage && (field.required || field.value.trim() !== '');
        field.classList.toggle('is-valid', showValid);
    }

    function computeCustomValidity(field) {
        field.setCustomValidity('');

        if (field.id === 'dob' && field.value) {
            const today = new Date().toISOString().split('T')[0];
            if (field.value > today) {
                field.setCustomValidity('Date of birth cannot be in the future.');
            }
        }

        if (field.id === 'resume' && field.files && field.files.length > 0) {
            const fileName = field.files[0].name.toLowerCase();
            const hasValidExt = ALLOWED_RESUME_EXTENSIONS.some((ext) => fileName.endsWith(ext));
            if (!hasValidExt) {
                field.setCustomValidity('Please upload a .pdf, .doc, or .docx file.');
            }
        }

        if (field.validity.valid) {
            return '';
        }

        if (field.validity.valueMissing) {
            return field.type === 'checkbox'
                ? 'You must accept the terms and conditions.'
                : 'This field is required.';
        }
        if (field.validity.tooShort) {
            return `Please enter at least ${field.minLength} characters.`;
        }
        if (field.validity.typeMismatch) {
            if (field.type === 'email') return 'Please enter a valid email address.';
            if (field.type === 'url') return 'Please enter a valid URL (e.g., https://example.com).';
        }
        if (field.validity.patternMismatch && field.id === 'phone') {
            return 'Enter a valid phone number (10-16 digits, optional + or -).';
        }

        return field.validationMessage;
    }

    function validateField(field, showUI = true) {
        const errorMessage = computeCustomValidity(field);
        if (showUI) {
            setFieldState(field, errorMessage);
        }
        return !errorMessage;
    }

    function validateSkills(showUI = true) {
        const checked = skillsGroup.querySelectorAll('input[name="skills"]:checked');
        const isValid = checked.length > 0;
        if (showUI) {
            skillsError.textContent = isValid ? '' : 'Please select at least one skill.';
        }
        return isValid;
    }

    function updateSubmitButtonState() {
        const allFieldsValid = trackedFields.every((field) => validateField(field, false));
        const skillsValid = validateSkills(false);
        submitBtn.disabled = !(allFieldsValid && skillsValid);
    }

    // --- Textarea Character Counter ---
    function updateAddressCounter() {
        const maxLength = Number(addressInput.getAttribute('maxlength')) || 200;
        const currentLength = addressInput.value.length;
        addressCounter.textContent = `${currentLength} / ${maxLength}`;
        addressCounter.classList.toggle('is-warning', currentLength >= maxLength * 0.8 && currentLength < maxLength);
        addressCounter.classList.toggle('is-limit', currentLength >= maxLength);
    }

    // --- Password Strength Feedback ---
    function updatePasswordStrength() {
        const value = passwordInput.value;
        strengthFill.classList.remove(...STRENGTH_CLASSES);
        strengthText.classList.remove(...STRENGTH_CLASSES);

        if (!value) {
            strengthText.textContent = 'Strength: Not entered';
            return;
        }

        let score = 0;
        if (value.length >= 8) score += 1;
        if (/[a-z]/.test(value)) score += 1;
        if (/[A-Z]/.test(value)) score += 1;
        if (/[0-9]/.test(value)) score += 1;
        if (/[^A-Za-z0-9]/.test(value)) score += 1;

        if (score <= 2) {
            strengthFill.classList.add('strength-weak');
            strengthText.classList.add('strength-weak');
            strengthText.textContent = 'Strength: Weak (use 8+ chars, numbers & symbols)';
        } else if (score <= 4) {
            strengthFill.classList.add('strength-medium');
            strengthText.classList.add('strength-medium');
            strengthText.textContent = 'Strength: Medium';
        } else {
            strengthFill.classList.add('strength-strong');
            strengthText.classList.add('strength-strong');
            strengthText.textContent = 'Strength: Strong';
        }
    }

    // --- Dynamic Selected Skills List & Search Filter ---
    function renderSelectedSkills() {
        const checkedBoxes = Array.from(
            skillsGroup.querySelectorAll('input[name="skills"]:checked')
        );

        selectedSkillsList.textContent = '';
        selectedSkillsCount.textContent = String(checkedBoxes.length);

        checkedBoxes.forEach((checkbox) => {
            const li = document.createElement('li');
            li.classList.add('skill-tag');
            li.dataset.skill = checkbox.value;

            const labelSpan = document.createElement('span');
            labelSpan.textContent = checkbox.value;

            const removeBtn = document.createElement('button');
            removeBtn.type = 'button';
            removeBtn.classList.add('skill-tag-remove');
            removeBtn.setAttribute('aria-label', `Remove ${checkbox.value}`);
            removeBtn.textContent = '\u00D7';

            li.append(labelSpan, removeBtn);
            selectedSkillsList.appendChild(li);
        });
    }

    function filterSkillCheckboxes() {
        const query = searchInput.value.trim().toLowerCase();
        const items = skillsGroup.querySelectorAll('.checkbox-item');

        items.forEach((item) => {
            const checkbox = item.querySelector('input[type="checkbox"]');
            const matches = !query || checkbox.value.toLowerCase().includes(query);
            item.classList.toggle('hidden', !matches);
        });
    }

    // --- Tabs (dataset + Event Delegation + Keyboard) ---
    function activateTab(targetBtn) {
        if (!tabsRoot || !targetBtn) return;

        const targetPanelId = targetBtn.dataset.tabTarget;
        const buttons = tabsRoot.querySelectorAll('[data-tab-target]');
        const panels = tabsRoot.querySelectorAll('[data-tab-panel]');

        buttons.forEach((btn) => {
            const isSelected = btn === targetBtn;
            btn.classList.toggle('is-active', isSelected);
            btn.setAttribute('aria-selected', String(isSelected));
        });

        panels.forEach((panel) => {
            const isMatch = panel.dataset.tabPanel === targetPanelId;
            panel.classList.toggle('is-active', isMatch);
            panel.hidden = !isMatch;
        });
    }

    // --- Status Banner & Timers ---
    function clearStatusTimers() {
        if (statusTimeoutId !== null) {
            clearTimeout(statusTimeoutId);
            statusTimeoutId = null;
        }
        if (statusIntervalId !== null) {
            clearInterval(statusIntervalId);
            statusIntervalId = null;
        }
    }

    function hideStatusBanner() {
        clearStatusTimers();
        formStatus.classList.add('hidden');
        formStatus.classList.remove('is-success', 'is-info', 'is-error');
        formStatus.textContent = '';
    }

    function showStatusBanner(message, type, durationSeconds = 0) {
        clearStatusTimers();
        formStatus.classList.remove('hidden', 'is-success', 'is-info', 'is-error');
        formStatus.classList.add(`is-${type}`);

        if (durationSeconds > 0 && type === 'success') {
            let remaining = durationSeconds;
            formStatus.textContent = `${message} (Hiding in ${remaining}s)`;
            statusIntervalId = setInterval(() => {
                remaining -= 1;
                if (remaining <= 0) {
                    hideStatusBanner();
                } else {
                    formStatus.textContent = `${message} (Hiding in ${remaining}s)`;
                }
            }, 1000);
        } else {
            formStatus.textContent = message;
            if (durationSeconds > 0) {
                statusTimeoutId = setTimeout(hideStatusBanner, durationSeconds * 1000);
            }
        }
    }

    // --- Confirmation Modal ---
    function buildSummaryRow(label, value) {
        const row = document.createElement('div');
        row.classList.add('modal-summary-item');

        const labelSpan = document.createElement('span');
        labelSpan.classList.add('modal-summary-label');
        labelSpan.textContent = label;

        const valueSpan = document.createElement('span');
        valueSpan.classList.add('modal-summary-value');
        valueSpan.textContent = value;

        row.append(labelSpan, valueSpan);
        return row;
    }

    function openConfirmModal() {
        const formData = new FormData(form);
        const selectedSkills = formData.getAll('skills');
        const resumeFile = formData.get('resume');
        const resumeName = resumeFile && resumeFile.name ? resumeFile.name : 'None';

        modalSummary.textContent = '';
        const list = document.createElement('div');
        list.classList.add('modal-summary-list');

        list.append(
            buildSummaryRow('Full Name', String(formData.get('full_name') || '')),
            buildSummaryRow('Email', String(formData.get('email') || '')),
            buildSummaryRow('Phone', String(formData.get('phone') || '')),
            buildSummaryRow('Milestone', String(formData.get('milestone') || '')),
            buildSummaryRow('Skill Level', `${formData.get('skill') || '5'} / 10`),
            buildSummaryRow('Selected Skills', selectedSkills.join(', ')),
            buildSummaryRow('Resume', resumeName)
        );

        modalSummary.appendChild(list);

        lastFocusedElement = document.activeElement;
        modal.classList.remove('hidden');
        modal.setAttribute('aria-hidden', 'false');
        modalConfirmBtn.focus();
    }

    function closeConfirmModal() {
        if (modal.classList.contains('hidden')) return;
        modal.classList.add('hidden');
        modal.setAttribute('aria-hidden', 'true');
        if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
            lastFocusedElement.focus();
            lastFocusedElement = null;
        }
    }

    // --- Event Listeners ---
    form.addEventListener('input', (event) => {
        const target = event.target;
        if (!target.matches('input, select, textarea')) return;

        if (target === addressInput) updateAddressCounter();
        if (target === passwordInput) updatePasswordStrength();
        if (target === skillRange) skillValue.textContent = skillRange.value;
        if (target === searchInput) filterSkillCheckboxes();

        if (target.name !== 'skills') {
            validateField(target, true);
        }
        updateSubmitButtonState();
    });

    form.addEventListener('change', (event) => {
        const target = event.target;
        if (target.name === 'skills') return;
        if (target.matches('input, select, textarea')) {
            validateField(target, true);
            updateSubmitButtonState();
        }
    });

    form.addEventListener(
        'blur',
        (event) => {
            const target = event.target;
            if (target.name === 'skills') return;
            if (target.matches('input, select, textarea')) {
                validateField(target, true);
                updateSubmitButtonState();
            }
        },
        true
    );

    // Event delegation for skill checkboxes
    skillsGroup.addEventListener('change', (event) => {
        if (event.target.matches('input[name="skills"]')) {
            renderSelectedSkills();
            validateSkills(true);
            updateSubmitButtonState();
        }
    });

    // Event delegation for removing skill tags
    selectedSkillsList.addEventListener('click', (event) => {
        const removeBtn = event.target.closest('.skill-tag-remove');
        if (!removeBtn) return;

        const tag = removeBtn.closest('.skill-tag');
        if (!tag) return;

        const skillValueToRemove = tag.dataset.skill;
        const checkbox = skillsGroup.querySelector(
            `input[name="skills"][value="${CSS.escape(skillValueToRemove)}"]`
        );
        if (checkbox) {
            checkbox.checked = false;
        }

        renderSelectedSkills();
        validateSkills(true);
        updateSubmitButtonState();
    });

    // Event delegation & keyboard navigation for Tabs
    if (tabList) {
        tabList.addEventListener('click', (event) => {
            const btn = event.target.closest('[data-tab-target]');
            if (btn) activateTab(btn);
        });

        tabList.addEventListener('keydown', (event) => {
            const tabs = Array.from(tabList.querySelectorAll('[data-tab-target]'));
            const currentIndex = tabs.indexOf(event.target);
            if (currentIndex === -1) return;

            let nextIndex = null;
            if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length;
            else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
            else if (event.key === 'Home') nextIndex = 0;
            else if (event.key === 'End') nextIndex = tabs.length - 1;

            if (nextIndex !== null) {
                event.preventDefault();
                tabs[nextIndex].focus();
                activateTab(tabs[nextIndex]);
            }
        });
    }

    // Form submit -> validate -> open modal
    form.addEventListener('submit', (event) => {
        event.preventDefault();

        let firstInvalid = null;
        trackedFields.forEach((field) => {
            const valid = validateField(field, true);
            if (!valid && !firstInvalid) {
                firstInvalid = field;
            }
        });

        const skillsValid = validateSkills(true);
        updateSubmitButtonState();

        if (firstInvalid) {
            firstInvalid.focus();
            showStatusBanner('Please fix the highlighted errors before submitting.', 'error', 4);
            return;
        }

        if (!skillsValid) {
            skillsGroup.querySelector('input[name="skills"]').focus();
            showStatusBanner('Please select at least one skill before submitting.', 'error', 4);
            return;
        }

        openConfirmModal();
    });

    // Modal delegation & Escape handling
    modal.addEventListener('click', (event) => {
        if (event.target === modal || event.target.closest('[data-modal-close]')) {
            closeConfirmModal();
        }
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && !modal.classList.contains('hidden')) {
            closeConfirmModal();
        }
    });

    modalConfirmBtn.addEventListener('click', () => {
        const applicantName = document.getElementById('fullname').value.trim();
        closeConfirmModal();
        showStatusBanner(
            `Registration submitted successfully for ${applicantName}!`,
            'success',
            5
        );
    });

    // Reset action
    form.addEventListener('reset', () => {
        setTimeout(() => {
            trackedFields.forEach((field) => {
                field.setCustomValidity('');
                field.classList.remove('is-valid', 'is-invalid');
                const errorEl = getErrorElement(field);
                if (errorEl) errorEl.textContent = '';
            });

            skillsError.textContent = '';
            skillValue.textContent = skillRange.value;
            filterSkillCheckboxes();
            renderSelectedSkills();
            updateAddressCounter();
            updatePasswordStrength();
            updateSubmitButtonState();
            showStatusBanner('Form has been reset to its original state.', 'info', 3);
        }, 0);
    });

    // Initial state on load
    updateAddressCounter();
    updatePasswordStrength();
    renderSelectedSkills();
    updateSubmitButtonState();
});
