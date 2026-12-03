package io.github.clockworkcastle.quartermaster.repository;

import org.aopalliance.intercept.MethodInterceptor;
import org.aopalliance.intercept.MethodInvocation;
import org.springframework.aop.framework.ProxyFactory;
import org.springframework.aop.support.AopUtils;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.stereotype.Component;
import org.springframework.stereotype.Repository;

import io.github.clockworkcastle.quartermaster.debug.ApiCalls;

/**
 * What every @Repository (the template's and an app's) gets, with nothing to write:
 * <ul>
 *   <li>each call runs with the database's connection kept for it (Store.connected), so a repository that calls
 *       another, or a query inside a query, doesn't wait on itself (SQLite: one connection);</li>
 *   <li>each call is in the trace by its name, e.g. {@code GameRepository.upcoming (0.4 ms)}: the Spring convention,
 *       never the SQL or its values. (Only while Request Tracing is on: otherwise nothing's recorded.)</li>
 * </ul>
 */
@Component
public class RepositorySupport implements BeanPostProcessor {

    private final ObjectProvider<Store> store;
    private final ThreadLocal<int[]> depth = ThreadLocal.withInitial(() -> new int[1]);

    public RepositorySupport(ObjectProvider<Store> store) {
        this.store = store;
    }

    @Override
    public Object postProcessAfterInitialization(Object bean, String beanName) {
        Class<?> type = AopUtils.getTargetClass(bean);
        if (!AnnotatedElementUtils.hasAnnotation(type, Repository.class)) {
            return bean;
        }
        ProxyFactory proxy = new ProxyFactory(bean);
        proxy.setProxyTargetClass(true);
        proxy.addAdvice(new Calls(type.getSimpleName()));
        return proxy.getProxy(type.getClassLoader());
    }

    private final class Calls implements MethodInterceptor {
        private final String repository;

        Calls(String repository) {
            this.repository = repository;
        }

        @Override
        public Object invoke(MethodInvocation call) throws Throwable {
            if (call.getMethod().getDeclaringClass() == Object.class) {
                return call.proceed();
            }
            int[] d = depth.get();
            long t0 = System.nanoTime();
            d[0]++;
            ApiCalls.inRepository(true);
            try {
                Store s = store.getIfAvailable();
                if (s == null) {
                    return call.proceed();
                }
                Throwable[] thrown = new Throwable[1];
                Object out = s.connected(() -> {
                    try {
                        return call.proceed();
                    } catch (RuntimeException | Error e) {
                        throw e;
                    } catch (Throwable e) {
                        thrown[0] = e;
                        return null;
                    }
                });
                if (thrown[0] != null) {
                    throw thrown[0];
                }
                return out;
            } finally {
                ApiCalls.inRepository(false);
                if (--d[0] == 0) {   // the outermost call only (one that calls another counts once)
                    ApiCalls.repository(repository + "." + call.getMethod().getName(), System.nanoTime() - t0);
                }
            }
        }
    }
}
