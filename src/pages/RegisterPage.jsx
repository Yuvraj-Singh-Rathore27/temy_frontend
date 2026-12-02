import { useState } from 'react';
import { Building2, IdCard, Lock, Mail, User } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { AuthLayout } from '../components/layout/AuthLayout.jsx';
import { Button } from '../components/ui/Button.jsx';
import { Input } from '../components/ui/Input.jsx';
import { ErrorState } from '../components/ui/States.jsx';
import { useForm } from '../hooks/useForm.js';
import { isEmail, validateName, validatePassword } from '../utils/validation.js';

function validate({ name, email, employeeId, department, password, confirm }) {
  const errors = {};
  const nameError = validateName(name);
  if (nameError) errors.name = nameError;
  if (!isEmail(email)) errors.email = 'Enter a valid email address';
  const passwordError = validatePassword(password);
  if (passwordError) errors.password = passwordError;
  if (confirm !== password) errors.confirm = 'Passwords do not match';
  if (employeeId.trim().length > 50) errors.employeeId = 'Employee ID must be at most 50 characters';
  if (department.trim().length > 100) errors.department = 'Department must be at most 100 characters';
  return errors;
}

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [formError, setFormError] = useState('');
  const form = useForm({ name: '', email: '', employeeId: '', department: '', password: '', confirm: '' }, validate);

  const onSubmit = form.handleSubmit(async ({ name, email, employeeId, department, password }) => {
    setFormError('');
    try {
      // Create the account. With email verification on (server setting), the verify page
      // confirms the emailed code; otherwise the user is already signed in.
      const result = await register({
        name: name.trim(),
        email: email.trim(),
        // Both optional: left out when empty.
        employeeId: employeeId.trim() || undefined,
        department: department.trim() || undefined,
        password,
      });
      if (result.requiresVerification) navigate('/verify-email', { state: result });
      else navigate('/', { replace: true });
    } catch (error) {
      form.setErrors(error.fieldErrors ?? {});
      setFormError(error.code === 'VALIDATION_ERROR' ? '' : error.message);
    }
  });

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It takes less than a minute."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-brand-600 hover:text-brand-700">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <ErrorState message={formError} onDismiss={() => setFormError('')} />
        <Input label="Full name" icon={User} autoComplete="name" autoFocus placeholder="Jane Doe" maxLength={80} {...form.field('name')} />
        <Input label="Email" type="email" icon={Mail} autoComplete="email" placeholder="you@example.com" {...form.field('email')} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Employee ID (optional)"
            icon={IdCard}
            autoComplete="off"
            placeholder="e.g. EMP1024"
            maxLength={50}
            {...form.field('employeeId')}
          />
          <Input
            label="Department (optional)"
            icon={Building2}
            autoComplete="organization-title"
            placeholder="e.g. Sales"
            maxLength={100}
            {...form.field('department')}
          />
        </div>
        <Input
          label="Password"
          type="password"
          icon={Lock}
          autoComplete="new-password"
          placeholder="At least 8 characters"
          hint="Use 8+ characters with at least one letter and one number."
          {...form.field('password')}
        />
        <Input
          label="Confirm password"
          type="password"
          icon={Lock}
          autoComplete="new-password"
          placeholder="Repeat your password"
          {...form.field('confirm')}
        />
        <Button type="submit" size="lg" fullWidth loading={form.submitting}>
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
