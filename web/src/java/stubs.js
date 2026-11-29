// Declarations of the JDK subset available to offline Java code. Parsed with the Java parser in stub mode.
// A trailing string literal gives the JS name of a member when overloads share an arity; otherwise the
// JS name is `name$arity` (constructors: `$init$arity`). runtime.js implements every member listed here.

export const STUBS = String.raw`
package java.lang;
public class Object {
  public Object();
  public boolean equals(Object o);
  public int hashCode();
  public String toString();
  public final Class<?> getClass();
}
public final class Class<T> {
  public String getSimpleName();
  public String getName();
  public String toString();
}
public interface Comparable<T> { int compareTo(T o); }
public interface CharSequence { int length(); char charAt(int index); String toString(); boolean isEmpty(); }
public interface Iterable<T> { java.util.Iterator<T> iterator(); default void forEach(java.util.function.Consumer<? super T> action); }
public interface Runnable { void run(); }
public interface AutoCloseable { void close(); }
public final class String implements Comparable<String>, CharSequence {
  public static final java.util.Comparator<String> CASE_INSENSITIVE_ORDER;
  public String() "$init$0";
  public String(String s) "$init$S";
  public String(char[] value) "$init$CA";
  public String(StringBuilder sb) "$init$SB";
  public String(char[] value, int offset, int count) "$init$3";
  public int length();
  public char charAt(int index);
  public boolean isEmpty();
  public boolean isBlank();
  public String substring(int begin) "substring$1";
  public String substring(int begin, int end) "substring$2";
  public CharSequence subSequence(int begin, int end);
  public int indexOf(int ch) "indexOf$I";
  public int indexOf(String s) "indexOf$S";
  public int indexOf(int ch, int from) "indexOf$II";
  public int indexOf(String s, int from) "indexOf$SI";
  public int lastIndexOf(int ch) "lastIndexOf$I";
  public int lastIndexOf(String s) "lastIndexOf$S";
  public int lastIndexOf(int ch, int from) "lastIndexOf$II";
  public int lastIndexOf(String s, int from) "lastIndexOf$SI";
  public boolean contains(CharSequence s);
  public boolean startsWith(String prefix) "startsWith$1";
  public boolean startsWith(String prefix, int offset) "startsWith$2";
  public boolean endsWith(String suffix);
  public boolean equals(Object o);
  public boolean equalsIgnoreCase(String s);
  public boolean contentEquals(CharSequence s);
  public int compareTo(String s);
  public int compareToIgnoreCase(String s);
  public int hashCode();
  public String toLowerCase();
  public String toUpperCase();
  public String trim();
  public String strip();
  public String stripLeading();
  public String stripTrailing();
  public char[] toCharArray();
  public java.util.stream.IntStream chars();
  public String[] split(String regex) "split$1";
  public String[] split(String regex, int limit) "split$2";
  public String replace(char a, char b) "replace$CC";
  public String replace(CharSequence a, CharSequence b) "replace$SS";
  public String replaceAll(String regex, String replacement);
  public String replaceFirst(String regex, String replacement);
  public boolean matches(String regex);
  public String repeat(int count);
  public String concat(String s);
  public String intern();
  public String toString();
  public int codePointAt(int index);
  public static String valueOf(Object o) "valueOf$O";
  public static String valueOf(int i) "valueOf$I";
  public static String valueOf(long l) "valueOf$J";
  public static String valueOf(char c) "valueOf$C";
  public static String valueOf(double d) "valueOf$D";
  public static String valueOf(float f) "valueOf$F";
  public static String valueOf(boolean b) "valueOf$Z";
  public static String valueOf(char[] chars) "valueOf$CA";
  public static String valueOf(char[] chars, int offset, int count);
  public static String copyValueOf(char[] chars);
  public static String join(CharSequence sep, CharSequence... parts) "join$V";
  public static String join(CharSequence sep, Iterable<? extends CharSequence> parts) "join$I";
  public static String format(String fmt, Object... args);
}
public final class StringBuilder implements CharSequence, Comparable<StringBuilder> {
  public StringBuilder() "$init$0";
  public StringBuilder(int capacity) "$init$I";
  public StringBuilder(String s) "$init$S";
  public StringBuilder(CharSequence s) "$init$CS";
  public StringBuilder append(Object o) "append$O";
  public StringBuilder append(String s) "append$S";
  public StringBuilder append(CharSequence s) "append$CS";
  public StringBuilder append(char c) "append$C";
  public StringBuilder append(int i) "append$I";
  public StringBuilder append(long l) "append$J";
  public StringBuilder append(double d) "append$D";
  public StringBuilder append(float f) "append$F";
  public StringBuilder append(boolean b) "append$Z";
  public StringBuilder append(char[] chars) "append$CA";
  public StringBuilder append(CharSequence s, int start, int end) "append$3";
  public StringBuilder insert(int offset, Object o) "insert$O";
  public StringBuilder insert(int offset, String s) "insert$S";
  public StringBuilder insert(int offset, char c) "insert$C";
  public StringBuilder insert(int offset, int i) "insert$I";
  public StringBuilder insert(int offset, long l) "insert$J";
  public StringBuilder insert(int offset, double d) "insert$D";
  public StringBuilder insert(int offset, boolean b) "insert$Z";
  public StringBuilder insert(int offset, char[] chars) "insert$CA";
  public StringBuilder reverse();
  public StringBuilder deleteCharAt(int index);
  public StringBuilder delete(int start, int end);
  public StringBuilder replace(int start, int end, String s);
  public void setCharAt(int index, char c);
  public void setLength(int len);
  public char charAt(int index);
  public int length();
  public boolean isEmpty();
  public int indexOf(String s) "indexOf$1";
  public int indexOf(String s, int from) "indexOf$2";
  public int lastIndexOf(String s) "lastIndexOf$1";
  public int lastIndexOf(String s, int from) "lastIndexOf$2";
  public String substring(int start) "substring$1";
  public String substring(int start, int end) "substring$2";
  public int capacity();
  public int compareTo(StringBuilder o);
  public java.util.stream.IntStream chars();
  public String toString();
}
public final class StringBuffer implements CharSequence {
  public StringBuffer() "$init$0";
  public StringBuffer(int capacity) "$init$I";
  public StringBuffer(String s) "$init$S";
  public StringBuffer append(Object o) "append$O";
  public StringBuffer append(String s) "append$S";
  public StringBuffer append(CharSequence s) "append$CS";
  public StringBuffer append(char c) "append$C";
  public StringBuffer append(int i) "append$I";
  public StringBuffer append(long l) "append$J";
  public StringBuffer append(double d) "append$D";
  public StringBuffer append(boolean b) "append$Z";
  public StringBuffer append(char[] chars) "append$CA";
  public StringBuffer insert(int offset, String s) "insert$S";
  public StringBuffer insert(int offset, char c) "insert$C";
  public StringBuffer insert(int offset, int i) "insert$I";
  public StringBuffer reverse();
  public StringBuffer deleteCharAt(int index);
  public StringBuffer delete(int start, int end);
  public void setCharAt(int index, char c);
  public void setLength(int len);
  public char charAt(int index);
  public int length();
  public boolean isEmpty();
  public int indexOf(String s) "indexOf$1";
  public String substring(int start) "substring$1";
  public String substring(int start, int end) "substring$2";
  public String toString();
}
public abstract class Number {
  public abstract int intValue();
  public abstract long longValue();
  public abstract double doubleValue();
  public abstract float floatValue();
  public short shortValue();
  public byte byteValue();
}
public final class Integer extends Number implements Comparable<Integer> {
  public static final int MAX_VALUE = 2147483647;
  public static final int MIN_VALUE = -2147483648;
  public static final int SIZE = 32;
  public static final int BYTES = 4;
  public Integer(int v) "$init$I";
  public int intValue();
  public long longValue();
  public double doubleValue();
  public float floatValue();
  public int compareTo(Integer o);
  public boolean equals(Object o);
  public int hashCode();
  public String toString();
  public static int parseInt(String s) "parseInt$1";
  public static int parseInt(String s, int radix) "parseInt$2";
  public static Integer valueOf(int i) "valueOf$I";
  public static Integer valueOf(String s) "valueOf$S";
  public static Integer valueOf(String s, int radix) "valueOf$SI";
  public static String toString(int i) "toString$I";
  public static String toString(int i, int radix) "toString$II";
  public static String toBinaryString(int i);
  public static String toHexString(int i);
  public static String toOctalString(int i);
  public static int compare(int a, int b);
  public static int sum(int a, int b);
  public static int max(int a, int b);
  public static int min(int a, int b);
  public static int signum(int i);
  public static int bitCount(int i);
  public static int reverse(int i);
  public static int reverseBytes(int i);
  public static int highestOneBit(int i);
  public static int lowestOneBit(int i);
  public static int numberOfLeadingZeros(int i);
  public static int numberOfTrailingZeros(int i);
  public static int rotateLeft(int i, int d);
  public static int rotateRight(int i, int d);
  public static int abs(int i);
  public static int hashCode(int i) "hashCode$I";
  public static int parseUnsignedInt(String s);
  public static int divideUnsigned(int a, int b);
  public static int remainderUnsigned(int a, int b);
  public static int compareUnsigned(int a, int b);
  public static String toUnsignedString(int i);
}
public final class Long extends Number implements Comparable<Long> {
  public static final long MAX_VALUE = 9223372036854775807L;
  public static final long MIN_VALUE = -9223372036854775808L;
  public static final int SIZE = 64;
  public Long(long v) "$init$J";
  public int intValue();
  public long longValue();
  public double doubleValue();
  public float floatValue();
  public int compareTo(Long o);
  public boolean equals(Object o);
  public int hashCode();
  public String toString();
  public static long parseLong(String s) "parseLong$1";
  public static long parseLong(String s, int radix) "parseLong$2";
  public static Long valueOf(long l) "valueOf$J";
  public static Long valueOf(String s) "valueOf$S";
  public static String toString(long l) "toString$J";
  public static String toString(long l, int radix) "toString$JI";
  public static String toBinaryString(long l);
  public static String toHexString(long l);
  public static int compare(long a, long b);
  public static long sum(long a, long b);
  public static long max(long a, long b);
  public static long min(long a, long b);
  public static int signum(long l);
  public static int bitCount(long l);
  public static long highestOneBit(long l);
  public static long lowestOneBit(long l);
  public static int numberOfLeadingZeros(long l);
  public static int numberOfTrailingZeros(long l);
  public static long abs(long l);
  public static int hashCode(long l) "hashCode$J";
}
public final class Short extends Number implements Comparable<Short> {
  public static final short MAX_VALUE = 32767;
  public static final short MIN_VALUE = -32768;
  public int intValue();
  public long longValue();
  public double doubleValue();
  public float floatValue();
  public int compareTo(Short o);
  public boolean equals(Object o);
  public int hashCode();
  public String toString();
  public static short parseShort(String s);
  public static Short valueOf(short s);
  public static int compare(short a, short b);
}
public final class Byte extends Number implements Comparable<Byte> {
  public static final byte MAX_VALUE = 127;
  public static final byte MIN_VALUE = -128;
  public int intValue();
  public long longValue();
  public double doubleValue();
  public float floatValue();
  public int compareTo(Byte o);
  public boolean equals(Object o);
  public int hashCode();
  public String toString();
  public static byte parseByte(String s);
  public static Byte valueOf(byte b);
  public static int compare(byte a, byte b);
}
public final class Double extends Number implements Comparable<Double> {
  public static final double MAX_VALUE = 1.7976931348623157E308;
  public static final double MIN_VALUE = 4.9E-324;
  public static final double POSITIVE_INFINITY = 1.0 / 0.0;
  public static final double NEGATIVE_INFINITY = -1.0 / 0.0;
  public static final double NaN = 0.0 / 0.0;
  public static final double MIN_NORMAL = 2.2250738585072014E-308;
  public Double(double v) "$init$D";
  public static double longBitsToDouble(long bits);
  public static long doubleToRawLongBits(double d);
  public int intValue();
  public long longValue();
  public double doubleValue();
  public float floatValue();
  public boolean isNaN() "isNaN$0";
  public boolean isInfinite() "isInfinite$0";
  public int compareTo(Double o);
  public boolean equals(Object o);
  public int hashCode();
  public String toString();
  public static double parseDouble(String s);
  public static Double valueOf(double d) "valueOf$D";
  public static Double valueOf(String s) "valueOf$S";
  public static String toString(double d) "toString$D";
  public static int compare(double a, double b);
  public static boolean isNaN(double d) "isNaN$D";
  public static boolean isInfinite(double d) "isInfinite$D";
  public static boolean isFinite(double d);
  public static double sum(double a, double b);
  public static double max(double a, double b);
  public static double min(double a, double b);
  public static long doubleToLongBits(double d);
  public static int hashCode(double d) "hashCode$D";
}
public final class Float extends Number implements Comparable<Float> {
  public static final float MAX_VALUE = 3.4028235E38f;
  public static final float MIN_VALUE = 1.4E-45f;
  public static final float POSITIVE_INFINITY = 1.0f / 0.0f;
  public static final float NEGATIVE_INFINITY = -1.0f / 0.0f;
  public static final float NaN = 0.0f / 0.0f;
  public int intValue();
  public long longValue();
  public double doubleValue();
  public float floatValue();
  public boolean isNaN() "isNaN$0";
  public int compareTo(Float o);
  public boolean equals(Object o);
  public int hashCode();
  public String toString();
  public static float parseFloat(String s);
  public static int floatToIntBits(float f);
  public static float intBitsToFloat(int bits);
  public static Float valueOf(float f);
  public static String toString(float f) "toString$F";
  public static int compare(float a, float b);
  public static boolean isNaN(float f) "isNaN$F";
  public static float max(float a, float b);
  public static float min(float a, float b);
}
public final class Character implements Comparable<Character> {
  public static final char MAX_VALUE = '\uffff';
  public static final char MIN_VALUE = '\u0000';
  public static final int MIN_RADIX = 2;
  public static final int MAX_RADIX = 36;
  public Character(char c) "$init$C";
  public char charValue();
  public int compareTo(Character o);
  public boolean equals(Object o);
  public int hashCode();
  public String toString();
  public static boolean isDigit(char c) "isDigit$C";
  public static boolean isDigit(int c) "isDigit$I";
  public static boolean isLetter(char c) "isLetter$C";
  public static boolean isLetter(int c) "isLetter$I";
  public static boolean isLetterOrDigit(char c) "isLetterOrDigit$C";
  public static boolean isLetterOrDigit(int c) "isLetterOrDigit$I";
  public static boolean isAlphabetic(int c);
  public static boolean isUpperCase(char c) "isUpperCase$C";
  public static boolean isUpperCase(int c) "isUpperCase$I";
  public static boolean isLowerCase(char c) "isLowerCase$C";
  public static boolean isLowerCase(int c) "isLowerCase$I";
  public static boolean isWhitespace(char c) "isWhitespace$C";
  public static boolean isWhitespace(int c) "isWhitespace$I";
  public static boolean isSpaceChar(char c);
  public static char toUpperCase(char c) "toUpperCase$C";
  public static int toUpperCase(int c) "toUpperCase$I";
  public static char toLowerCase(char c) "toLowerCase$C";
  public static int toLowerCase(int c) "toLowerCase$I";
  public static int getNumericValue(char c) "getNumericValue$C";
  public static int getNumericValue(int c) "getNumericValue$I";
  public static int digit(char c, int radix) "digit$C";
  public static int digit(int c, int radix) "digit$I";
  public static char forDigit(int digit, int radix);
  public static Character valueOf(char c);
  public static String toString(char c) "toString$C";
  public static String toString(int c) "toString$I";
  public static int compare(char a, char b);
  public static int hashCode(char c) "hashCode$C";
  public static char[] toChars(int c);
}
public final class Boolean implements Comparable<Boolean> {
  public static final Boolean TRUE;
  public static final Boolean FALSE;
  public boolean booleanValue();
  public int compareTo(Boolean o);
  public boolean equals(Object o);
  public int hashCode();
  public String toString();
  public static boolean parseBoolean(String s);
  public static Boolean valueOf(boolean b) "valueOf$Z";
  public static Boolean valueOf(String s) "valueOf$S";
  public static String toString(boolean b) "toString$Z";
  public static int compare(boolean a, boolean b);
  public static boolean logicalAnd(boolean a, boolean b);
  public static boolean logicalOr(boolean a, boolean b);
  public static boolean logicalXor(boolean a, boolean b);
}
public final class Math {
  public static final double PI = 3.141592653589793;
  public static final double E = 2.718281828459045;
  public static int abs(int a) "abs$I";
  public static long abs(long a) "abs$J";
  public static float abs(float a) "abs$F";
  public static double abs(double a) "abs$D";
  public static int max(int a, int b) "max$I";
  public static long max(long a, long b) "max$J";
  public static float max(float a, float b) "max$F";
  public static double max(double a, double b) "max$D";
  public static int min(int a, int b) "min$I";
  public static long min(long a, long b) "min$J";
  public static float min(float a, float b) "min$F";
  public static double min(double a, double b) "min$D";
  public static double pow(double a, double b);
  public static double sqrt(double a);
  public static double cbrt(double a);
  public static double floor(double a);
  public static double ceil(double a);
  public static double rint(double a);
  public static int round(float a) "round$F";
  public static long round(double a) "round$D";
  public static double exp(double a);
  public static double log(double a);
  public static double log10(double a);
  public static double log1p(double a);
  public static double sin(double a);
  public static double cos(double a);
  public static double tan(double a);
  public static double asin(double a);
  public static double acos(double a);
  public static double atan(double a);
  public static double atan2(double y, double x);
  public static double hypot(double x, double y);
  public static double toRadians(double a);
  public static double toDegrees(double a);
  public static double signum(double a) "signum$D";
  public static float signum(float a) "signum$F";
  public static double random();
  public static int floorDiv(int a, int b) "floorDiv$I";
  public static long floorDiv(long a, long b) "floorDiv$J";
  public static long floorDiv(long a, int b) "floorDiv$JI";
  public static int floorMod(int a, int b) "floorMod$I";
  public static long floorMod(long a, long b) "floorMod$J";
  public static int floorMod(long a, int b) "floorMod$JI";
  public static int addExact(int a, int b) "addExact$I";
  public static long addExact(long a, long b) "addExact$J";
  public static int subtractExact(int a, int b) "subtractExact$I";
  public static long subtractExact(long a, long b) "subtractExact$J";
  public static int multiplyExact(int a, int b) "multiplyExact$I";
  public static long multiplyExact(long a, long b) "multiplyExact$J";
  public static long multiplyExact(long a, int b) "multiplyExact$JI";
  public static int negateExact(int a) "negateExact$I";
  public static long negateExact(long a) "negateExact$J";
  public static int incrementExact(int a) "incrementExact$I";
  public static int decrementExact(int a) "decrementExact$I";
  public static int toIntExact(long a);
  public static int absExact(int a) "absExact$I";
  public static long absExact(long a) "absExact$J";
  public static int ceilDiv(int a, int b) "ceilDiv$I";
  public static long ceilDiv(long a, long b) "ceilDiv$J";
  public static int clamp(long v, int lo, int hi) "clamp$I";
  public static long clamp(long v, long lo, long hi) "clamp$J";
  public static double clamp(double v, double lo, double hi) "clamp$D";
}
public final class StrictMath {
  public static double sqrt(double a);
  public static double pow(double a, double b);
}
public final class System {
  public static final java.io.PrintStream out;
  public static final java.io.PrintStream err;
  public static long currentTimeMillis();
  public static long nanoTime();
  public static void arraycopy(Object src, int srcPos, Object dest, int destPos, int length);
  public static int identityHashCode(Object o);
  public static String lineSeparator();
}
public class Throwable {
  public Throwable() "$init$0";
  public Throwable(String message) "$init$S";
  public Throwable(String message, Throwable cause) "$init$2";
  public Throwable(Throwable cause) "$init$T";
  public String getMessage();
  public String getLocalizedMessage();
  public Throwable getCause();
  public void printStackTrace();
  public String toString();
}
public class Exception extends Throwable {
  public Exception() "$init$0";
  public Exception(String message) "$init$S";
  public Exception(String message, Throwable cause) "$init$2";
  public Exception(Throwable cause) "$init$T";
}
public class Error extends Throwable {
  public Error() "$init$0";
  public Error(String message) "$init$S";
}
public class RuntimeException extends Exception {
  public RuntimeException() "$init$0";
  public RuntimeException(String message) "$init$S";
  public RuntimeException(String message, Throwable cause) "$init$2";
  public RuntimeException(Throwable cause) "$init$T";
}
public class IllegalArgumentException extends RuntimeException {
  public IllegalArgumentException() "$init$0";
  public IllegalArgumentException(String message) "$init$S";
  public IllegalArgumentException(String message, Throwable cause) "$init$2";
}
public class IllegalStateException extends RuntimeException {
  public IllegalStateException() "$init$0";
  public IllegalStateException(String message) "$init$S";
}
public class ArithmeticException extends RuntimeException {
  public ArithmeticException() "$init$0";
  public ArithmeticException(String message) "$init$S";
}
public class IndexOutOfBoundsException extends RuntimeException {
  public IndexOutOfBoundsException() "$init$0";
  public IndexOutOfBoundsException(String message) "$init$S";
  public IndexOutOfBoundsException(int index) "$init$I";
}
public class ArrayIndexOutOfBoundsException extends IndexOutOfBoundsException {
  public ArrayIndexOutOfBoundsException() "$init$0";
  public ArrayIndexOutOfBoundsException(String message) "$init$S";
  public ArrayIndexOutOfBoundsException(int index) "$init$I";
}
public class StringIndexOutOfBoundsException extends IndexOutOfBoundsException {
  public StringIndexOutOfBoundsException() "$init$0";
  public StringIndexOutOfBoundsException(String message) "$init$S";
  public StringIndexOutOfBoundsException(int index) "$init$I";
}
public class NullPointerException extends RuntimeException {
  public NullPointerException() "$init$0";
  public NullPointerException(String message) "$init$S";
}
public class NumberFormatException extends IllegalArgumentException {
  public NumberFormatException() "$init$0";
  public NumberFormatException(String message) "$init$S";
}
public class UnsupportedOperationException extends RuntimeException {
  public UnsupportedOperationException() "$init$0";
  public UnsupportedOperationException(String message) "$init$S";
}
public class ClassCastException extends RuntimeException {
  public ClassCastException() "$init$0";
  public ClassCastException(String message) "$init$S";
}
public class NegativeArraySizeException extends RuntimeException {
  public NegativeArraySizeException() "$init$0";
  public NegativeArraySizeException(String message) "$init$S";
}
public class ArrayStoreException extends RuntimeException {
  public ArrayStoreException() "$init$0";
  public ArrayStoreException(String message) "$init$S";
}
public class CloneNotSupportedException extends Exception {
  public CloneNotSupportedException() "$init$0";
}
public class InterruptedException extends Exception {
  public InterruptedException() "$init$0";
  public InterruptedException(String message) "$init$S";
}
public class StackOverflowError extends Error {
  public StackOverflowError() "$init$0";
  public StackOverflowError(String message) "$init$S";
}
public class OutOfMemoryError extends Error {
  public OutOfMemoryError() "$init$0";
  public OutOfMemoryError(String message) "$init$S";
}
public class AssertionError extends Error {
  public AssertionError() "$init$0";
  public AssertionError(Object message) "$init$O";
}

package java.io;
public class PrintStream {
  public void println() "println$0";
  public void println(Object o) "println$O";
  public void println(String s) "println$S";
  public void println(char c) "println$C";
  public void println(int i) "println$I";
  public void println(long l) "println$J";
  public void println(double d) "println$D";
  public void println(float f) "println$F";
  public void println(boolean b) "println$Z";
  public void println(char[] s) "println$CA";
  public void print(Object o) "print$O";
  public void print(String s) "print$S";
  public void print(char c) "print$C";
  public void print(int i) "print$I";
  public void print(long l) "print$J";
  public void print(double d) "print$D";
  public void print(float f) "print$F";
  public void print(boolean b) "print$Z";
  public void print(char[] s) "print$CA";
  public PrintStream printf(String fmt, Object... args);
  public PrintStream format(String fmt, Object... args);
  public void flush();
}

package java.util.function;
public interface Function<T, R> {
  R apply(T t);
  default <V> Function<T, V> andThen(Function<? super R, ? extends V> after);
  default <V> Function<V, R> compose(Function<? super V, ? extends T> before);
  static <T> Function<T, T> identity();
}
public interface BiFunction<T, U, R> {
  R apply(T t, U u);
  default <V> BiFunction<T, U, V> andThen(Function<? super R, ? extends V> after);
}
public interface UnaryOperator<T> extends Function<T, T> { static <T> UnaryOperator<T> identity(); }
public interface BinaryOperator<T> extends BiFunction<T, T, T> {
  static <T> BinaryOperator<T> minBy(java.util.Comparator<? super T> c);
  static <T> BinaryOperator<T> maxBy(java.util.Comparator<? super T> c);
}
public interface Predicate<T> {
  boolean test(T t);
  default Predicate<T> and(Predicate<? super T> o);
  default Predicate<T> or(Predicate<? super T> o);
  default Predicate<T> negate();
  static <T> Predicate<T> not(Predicate<? super T> p);
  static <T> Predicate<T> isEqual(Object o);
}
public interface BiPredicate<T, U> { boolean test(T t, U u); }
public interface Supplier<T> { T get(); }
public interface Consumer<T> { void accept(T t); default Consumer<T> andThen(Consumer<? super T> after); }
public interface BiConsumer<T, U> { void accept(T t, U u); }
public interface IntBinaryOperator { int applyAsInt(int a, int b); }
public interface IntUnaryOperator { int applyAsInt(int a); }
public interface IntPredicate { boolean test(int v); }
public interface IntFunction<R> { R apply(int v); }
public interface IntConsumer { void accept(int v); }
public interface IntSupplier { int getAsInt(); }
public interface IntToLongFunction { long applyAsLong(int v); }
public interface IntToDoubleFunction { double applyAsDouble(int v); }
public interface ToIntFunction<T> { int applyAsInt(T t); }
public interface ToLongFunction<T> { long applyAsLong(T t); }
public interface ToDoubleFunction<T> { double applyAsDouble(T t); }
public interface ToIntBiFunction<T, U> { int applyAsInt(T t, U u); }
public interface LongBinaryOperator { long applyAsLong(long a, long b); }
public interface LongUnaryOperator { long applyAsLong(long a); }
public interface DoubleBinaryOperator { double applyAsDouble(double a, double b); }
public interface DoubleUnaryOperator { double applyAsDouble(double a); }
public interface BooleanSupplier { boolean getAsBoolean(); }

package java.util;
public interface Comparator<T> {
  int compare(T a, T b);
  default Comparator<T> reversed();
  default Comparator<T> thenComparing(Comparator<? super T> other) "thenComparing$C";
  default <U extends Comparable<? super U>> Comparator<T> thenComparing(java.util.function.Function<? super T, ? extends U> key) "thenComparing$F";
  default <U> Comparator<T> thenComparing(java.util.function.Function<? super T, ? extends U> key, Comparator<? super U> cmp) "thenComparing$2";
  default Comparator<T> thenComparingInt(java.util.function.ToIntFunction<? super T> key);
  default Comparator<T> thenComparingLong(java.util.function.ToLongFunction<? super T> key);
  default Comparator<T> thenComparingDouble(java.util.function.ToDoubleFunction<? super T> key);
  static <T, U extends Comparable<? super U>> Comparator<T> comparing(java.util.function.Function<? super T, ? extends U> key) "comparing$1";
  static <T, U> Comparator<T> comparing(java.util.function.Function<? super T, ? extends U> key, Comparator<? super U> cmp) "comparing$2";
  static <T> Comparator<T> comparingInt(java.util.function.ToIntFunction<? super T> key);
  static <T> Comparator<T> comparingLong(java.util.function.ToLongFunction<? super T> key);
  static <T> Comparator<T> comparingDouble(java.util.function.ToDoubleFunction<? super T> key);
  static <T extends Comparable<? super T>> Comparator<T> naturalOrder();
  static <T extends Comparable<? super T>> Comparator<T> reverseOrder();
  static <T> Comparator<T> nullsFirst(Comparator<? super T> c);
  static <T> Comparator<T> nullsLast(Comparator<? super T> c);
}
public interface Iterator<E> {
  boolean hasNext();
  E next();
  default void remove();
}
public interface ListIterator<E> extends Iterator<E> {
  boolean hasPrevious();
  E previous();
  int nextIndex();
  int previousIndex();
  void set(E e);
  void add(E e);
}
public interface Collection<E> extends Iterable<E> {
  int size();
  boolean isEmpty();
  boolean contains(Object o);
  boolean add(E e);
  boolean remove(Object o) "remove$O";
  boolean addAll(Collection<? extends E> c) "addAll$1";
  boolean removeAll(Collection<?> c);
  boolean retainAll(Collection<?> c);
  boolean containsAll(Collection<?> c);
  void clear();
  Object[] toArray() "toArray$0";
  <T> T[] toArray(T[] a) "toArray$A";
  default boolean removeIf(java.util.function.Predicate<? super E> filter);
  default java.util.stream.Stream<E> stream();
  boolean equals(Object o);
  int hashCode();
}
public interface SequencedCollection<E> extends Collection<E> {
  default E getFirst();
  default E getLast();
  default E removeFirst();
  default E removeLast();
  default void addFirst(E e);
  default void addLast(E e);
}
public interface List<E> extends SequencedCollection<E> {
  E get(int index);
  E set(int index, E e);
  void add(int index, E e) "add$2";
  E remove(int index) "remove$I";
  boolean addAll(int index, Collection<? extends E> c) "addAll$2";
  int indexOf(Object o);
  int lastIndexOf(Object o);
  List<E> subList(int from, int to);
  default void sort(Comparator<? super E> c);
  default void replaceAll(java.util.function.UnaryOperator<E> op);
  ListIterator<E> listIterator() "listIterator$0";
  ListIterator<E> listIterator(int index) "listIterator$1";
  default List<E> reversed();
  static <E> List<E> of(E... es);
  static <E> List<E> copyOf(Collection<? extends E> c);
}
public interface RandomAccess {}
public interface Queue<E> extends Collection<E> {
  boolean offer(E e);
  E poll();
  E peek();
  E remove() "remove$0";
  E element();
}
public interface Deque<E> extends Queue<E>, SequencedCollection<E> {
  void addFirst(E e);
  void addLast(E e);
  boolean offerFirst(E e);
  boolean offerLast(E e);
  E removeFirst();
  E removeLast();
  E pollFirst();
  E pollLast();
  E getFirst();
  E getLast();
  E peekFirst();
  E peekLast();
  void push(E e);
  E pop();
  Iterator<E> descendingIterator();
  boolean removeFirstOccurrence(Object o);
  boolean removeLastOccurrence(Object o);
}
public interface Set<E> extends Collection<E> {
  static <E> Set<E> of(E... es);
  static <E> Set<E> copyOf(Collection<? extends E> c);
}
public interface SortedSet<E> extends Set<E>, SequencedCollection<E> {
  E first();
  E last();
}
public interface NavigableSet<E> extends SortedSet<E> {
  E floor(E e);
  E ceiling(E e);
  E lower(E e);
  E higher(E e);
  E pollFirst();
  E pollLast();
  NavigableSet<E> descendingSet();
  Iterator<E> descendingIterator();
  SortedSet<E> headSet(E to) "headSet$1";
  NavigableSet<E> headSet(E to, boolean inclusive) "headSet$2";
  SortedSet<E> tailSet(E from) "tailSet$1";
  NavigableSet<E> tailSet(E from, boolean inclusive) "tailSet$2";
  SortedSet<E> subSet(E from, E to) "subSet$2";
  NavigableSet<E> subSet(E from, boolean fromInc, E to, boolean toInc) "subSet$4";
}
public interface Map<K, V> {
  int size();
  boolean isEmpty();
  boolean containsKey(Object key);
  boolean containsValue(Object value);
  V get(Object key);
  V put(K key, V value);
  V remove(Object key) "remove$O";
  default boolean remove(Object key, Object value) "remove$2";
  void putAll(Map<? extends K, ? extends V> m);
  void clear();
  Set<K> keySet();
  Collection<V> values();
  Set<Map.Entry<K, V>> entrySet();
  default V getOrDefault(Object key, V def);
  default V putIfAbsent(K key, V value);
  default V computeIfAbsent(K key, java.util.function.Function<? super K, ? extends V> fn);
  default V computeIfPresent(K key, java.util.function.BiFunction<? super K, ? super V, ? extends V> fn);
  default V compute(K key, java.util.function.BiFunction<? super K, ? super V, ? extends V> fn);
  default V merge(K key, V value, java.util.function.BiFunction<? super V, ? super V, ? extends V> fn);
  default void forEach(java.util.function.BiConsumer<? super K, ? super V> action);
  default V replace(K key, V value) "replace$2";
  default void replaceAll(java.util.function.BiFunction<? super K, ? super V, ? extends V> fn);
  boolean equals(Object o);
  int hashCode();
  static <K, V> Map<K, V> of() "of$0";
  static <K, V> Map<K, V> of(K k1, V v1) "of$2";
  static <K, V> Map<K, V> of(K k1, V v1, K k2, V v2) "of$4";
  static <K, V> Map<K, V> of(K k1, V v1, K k2, V v2, K k3, V v3) "of$6";
  static <K, V> Map<K, V> of(K k1, V v1, K k2, V v2, K k3, V v3, K k4, V v4) "of$8";
  static <K, V> Map<K, V> of(K k1, V v1, K k2, V v2, K k3, V v3, K k4, V v4, K k5, V v5) "of$10";
  static <K, V> Map<K, V> of(K k1, V v1, K k2, V v2, K k3, V v3, K k4, V v4, K k5, V v5, K k6, V v6) "of$12";
  static <K, V> Map<K, V> of(K k1, V v1, K k2, V v2, K k3, V v3, K k4, V v4, K k5, V v5, K k6, V v6, K k7, V v7) "of$14";
  static <K, V> Map<K, V> of(K k1, V v1, K k2, V v2, K k3, V v3, K k4, V v4, K k5, V v5, K k6, V v6, K k7, V v7, K k8, V v8) "of$16";
  static <K, V> Map<K, V> ofEntries(Map.Entry<? extends K, ? extends V>... entries);
  static <K, V> Map.Entry<K, V> entry(K k, V v);
  static <K, V> Map<K, V> copyOf(Map<? extends K, ? extends V> m);
  public interface Entry<K, V> {
    K getKey();
    V getValue();
    V setValue(V value);
    boolean equals(Object o);
    int hashCode();
    static <K extends Comparable<? super K>, V> Comparator<Map.Entry<K, V>> comparingByKey() "comparingByKey$0";
    static <K, V extends Comparable<? super V>> Comparator<Map.Entry<K, V>> comparingByValue() "comparingByValue$0";
    static <K, V> Comparator<Map.Entry<K, V>> comparingByKey(Comparator<? super K> c) "comparingByKey$1";
    static <K, V> Comparator<Map.Entry<K, V>> comparingByValue(Comparator<? super V> c) "comparingByValue$1";
  }
}
public interface SortedMap<K, V> extends Map<K, V> {
  K firstKey();
  K lastKey();
}
public interface NavigableMap<K, V> extends SortedMap<K, V> {
  Map.Entry<K, V> firstEntry();
  Map.Entry<K, V> lastEntry();
  Map.Entry<K, V> pollFirstEntry();
  Map.Entry<K, V> pollLastEntry();
  K floorKey(K key);
  K ceilingKey(K key);
  K lowerKey(K key);
  K higherKey(K key);
  Map.Entry<K, V> floorEntry(K key);
  Map.Entry<K, V> ceilingEntry(K key);
  Map.Entry<K, V> lowerEntry(K key);
  Map.Entry<K, V> higherEntry(K key);
  SortedMap<K, V> headMap(K to) "headMap$1";
  NavigableMap<K, V> headMap(K to, boolean inclusive) "headMap$2";
  SortedMap<K, V> tailMap(K from) "tailMap$1";
  NavigableMap<K, V> tailMap(K from, boolean inclusive) "tailMap$2";
  SortedMap<K, V> subMap(K from, K to) "subMap$2";
  NavigableMap<K, V> subMap(K from, boolean fromInc, K to, boolean toInc) "subMap$4";
  NavigableMap<K, V> descendingMap();
  NavigableSet<K> navigableKeySet();
  NavigableSet<K> descendingKeySet();
}
public abstract class AbstractMap<K, V> implements Map<K, V> {
  public String toString();
  public static class SimpleEntry<K, V> implements Map.Entry<K, V> {
    public SimpleEntry(K key, V value) "$init$2";
  }
  public static class SimpleImmutableEntry<K, V> implements Map.Entry<K, V> {
    public SimpleImmutableEntry(K key, V value) "$init$2";
  }
}
public abstract class AbstractCollection<E> implements Collection<E> {
  public String toString();
}
public class ArrayList<E> extends AbstractCollection<E> implements List<E>, RandomAccess {
  public ArrayList() "$init$0";
  public ArrayList(int capacity) "$init$I";
  public ArrayList(Collection<? extends E> c) "$init$C";
  public void ensureCapacity(int n);
  public void trimToSize();
}
public class LinkedList<E> extends AbstractCollection<E> implements List<E>, Deque<E> {
  public LinkedList() "$init$0";
  public LinkedList(Collection<? extends E> c) "$init$C";
}
public class Vector<E> extends AbstractCollection<E> implements List<E>, RandomAccess {
  public Vector() "$init$0";
}
public class Stack<E> extends Vector<E> {
  public Stack() "$init$0";
  public E push(E e);
  public E pop();
  public E peek();
  public boolean empty();
  public int search(Object o);
}
public class ArrayDeque<E> extends AbstractCollection<E> implements Deque<E> {
  public ArrayDeque() "$init$0";
  public ArrayDeque(int capacity) "$init$I";
  public ArrayDeque(Collection<? extends E> c) "$init$C";
}
public class PriorityQueue<E> extends AbstractCollection<E> implements Queue<E> {
  public PriorityQueue() "$init$0";
  public PriorityQueue(int capacity) "$init$I";
  public PriorityQueue(Comparator<? super E> cmp) "$init$Cmp";
  public PriorityQueue(int capacity, Comparator<? super E> cmp) "$init$2";
  public PriorityQueue(Collection<? extends E> c) "$init$C";
  public Comparator<? super E> comparator();
}
public class HashSet<E> extends AbstractCollection<E> implements Set<E> {
  public HashSet() "$init$0";
  public HashSet(int capacity) "$init$I";
  public HashSet(Collection<? extends E> c) "$init$C";
  public HashSet(int capacity, float loadFactor) "$init$2";
}
public class LinkedHashSet<E> extends HashSet<E> implements SequencedCollection<E> {
  public LinkedHashSet() "$init$0";
  public LinkedHashSet(int capacity) "$init$I";
  public LinkedHashSet(Collection<? extends E> c) "$init$C";
}
public class TreeSet<E> extends AbstractCollection<E> implements NavigableSet<E> {
  public TreeSet() "$init$0";
  public TreeSet(Comparator<? super E> cmp) "$init$Cmp";
  public TreeSet(Collection<? extends E> c) "$init$C";
}
public class HashMap<K, V> extends AbstractMap<K, V> implements Map<K, V> {
  public HashMap() "$init$0";
  public HashMap(int capacity) "$init$I";
  public HashMap(int capacity, float loadFactor) "$init$2";
  public HashMap(Map<? extends K, ? extends V> m) "$init$M";
}
public class LinkedHashMap<K, V> extends HashMap<K, V> {
  public LinkedHashMap() "$init$0";
  public LinkedHashMap(int capacity) "$init$I";
  public LinkedHashMap(int capacity, float loadFactor) "$init$2";
  public LinkedHashMap(int capacity, float loadFactor, boolean accessOrder) "$init$3";
  public LinkedHashMap(Map<? extends K, ? extends V> m) "$init$M";
  protected boolean removeEldestEntry(Map.Entry<K, V> eldest);
}
public class TreeMap<K, V> extends AbstractMap<K, V> implements NavigableMap<K, V> {
  public TreeMap() "$init$0";
  public TreeMap(Comparator<? super K> cmp) "$init$Cmp";
  public TreeMap(Map<? extends K, ? extends V> m) "$init$M";
}
public final class Arrays {
  public static void sort(int[] a) "sort$I";
  public static void sort(long[] a) "sort$J";
  public static void sort(char[] a) "sort$C";
  public static void sort(double[] a) "sort$D";
  public static void sort(float[] a) "sort$F";
  public static void sort(short[] a) "sort$S";
  public static void sort(byte[] a) "sort$B";
  public static void sort(Object[] a) "sort$O";
  public static <T> void sort(T[] a, Comparator<? super T> c) "sort$OC";
  public static void sort(int[] a, int from, int to) "sort$III";
  public static void sort(long[] a, int from, int to) "sort$JII";
  public static void sort(char[] a, int from, int to) "sort$CII";
  public static void sort(double[] a, int from, int to) "sort$DII";
  public static void sort(Object[] a, int from, int to) "sort$OII";
  public static <T> void sort(T[] a, int from, int to, Comparator<? super T> c) "sort$OIIC";
  public static void fill(int[] a, int v) "fill$I";
  public static void fill(long[] a, long v) "fill$J";
  public static void fill(char[] a, char v) "fill$C";
  public static void fill(double[] a, double v) "fill$D";
  public static void fill(float[] a, float v) "fill$F";
  public static void fill(boolean[] a, boolean v) "fill$Z";
  public static void fill(byte[] a, byte v) "fill$B";
  public static void fill(short[] a, short v) "fill$S";
  public static void fill(Object[] a, Object v) "fill$O";
  public static void fill(int[] a, int from, int to, int v) "fill$IIII";
  public static void fill(long[] a, int from, int to, long v) "fill$JIIJ";
  public static void fill(char[] a, int from, int to, char v) "fill$CIIC";
  public static void fill(double[] a, int from, int to, double v) "fill$DIID";
  public static void fill(boolean[] a, int from, int to, boolean v) "fill$ZIIZ";
  public static void fill(Object[] a, int from, int to, Object v) "fill$OIIO";
  public static int[] copyOf(int[] a, int n) "copyOf$I";
  public static long[] copyOf(long[] a, int n) "copyOf$J";
  public static char[] copyOf(char[] a, int n) "copyOf$C";
  public static double[] copyOf(double[] a, int n) "copyOf$D";
  public static boolean[] copyOf(boolean[] a, int n) "copyOf$Z";
  public static <T> T[] copyOf(T[] a, int n) "copyOf$O";
  public static int[] copyOfRange(int[] a, int from, int to) "copyOfRange$I";
  public static long[] copyOfRange(long[] a, int from, int to) "copyOfRange$J";
  public static char[] copyOfRange(char[] a, int from, int to) "copyOfRange$C";
  public static double[] copyOfRange(double[] a, int from, int to) "copyOfRange$D";
  public static boolean[] copyOfRange(boolean[] a, int from, int to) "copyOfRange$Z";
  public static <T> T[] copyOfRange(T[] a, int from, int to) "copyOfRange$O";
  public static <T> List<T> asList(T... a);
  public static String toString(int[] a) "toString$I";
  public static String toString(long[] a) "toString$J";
  public static String toString(char[] a) "toString$C";
  public static String toString(double[] a) "toString$D";
  public static String toString(float[] a) "toString$F";
  public static String toString(boolean[] a) "toString$Z";
  public static String toString(byte[] a) "toString$B";
  public static String toString(short[] a) "toString$S";
  public static String toString(Object[] a) "toString$O";
  public static String deepToString(Object[] a);
  public static boolean equals(int[] a, int[] b) "equals$I";
  public static boolean equals(long[] a, long[] b) "equals$J";
  public static boolean equals(char[] a, char[] b) "equals$C";
  public static boolean equals(double[] a, double[] b) "equals$D";
  public static boolean equals(boolean[] a, boolean[] b) "equals$Z";
  public static boolean equals(Object[] a, Object[] b) "equals$O";
  public static boolean deepEquals(Object[] a, Object[] b);
  public static int hashCode(int[] a) "hashCode$I";
  public static int hashCode(long[] a) "hashCode$J";
  public static int hashCode(char[] a) "hashCode$C";
  public static int hashCode(Object[] a) "hashCode$O";
  public static int deepHashCode(Object[] a);
  public static java.util.stream.IntStream stream(int[] a) "stream$I";
  public static java.util.stream.LongStream stream(long[] a) "stream$J";
  public static java.util.stream.DoubleStream stream(double[] a) "stream$D";
  public static <T> java.util.stream.Stream<T> stream(T[] a) "stream$O";
  public static java.util.stream.IntStream stream(int[] a, int from, int to) "stream$III";
  public static int binarySearch(int[] a, int key) "binarySearch$I";
  public static int binarySearch(long[] a, long key) "binarySearch$J";
  public static int binarySearch(char[] a, char key) "binarySearch$C";
  public static int binarySearch(double[] a, double key) "binarySearch$D";
  public static int binarySearch(Object[] a, Object key) "binarySearch$O";
  public static <T> int binarySearch(T[] a, T key, Comparator<? super T> c) "binarySearch$OC";
  public static int binarySearch(int[] a, int from, int to, int key) "binarySearch$IIII";
  public static void setAll(int[] a, java.util.function.IntUnaryOperator fn) "setAll$I";
  public static void setAll(long[] a, java.util.function.IntToLongFunction fn) "setAll$J";
  public static void setAll(double[] a, java.util.function.IntToDoubleFunction fn) "setAll$D";
  public static <T> void setAll(T[] a, java.util.function.IntFunction<? extends T> fn) "setAll$O";
}
public final class Collections {
  public static <T extends Comparable<? super T>> void sort(List<T> list) "sort$1";
  public static <T> void sort(List<T> list, Comparator<? super T> c) "sort$2";
  public static void reverse(List<?> list);
  public static void shuffle(List<?> list) "shuffle$1";
  public static void shuffle(List<?> list, Random rnd) "shuffle$2";
  public static void swap(List<?> list, int i, int j);
  public static <T extends Comparable<? super T>> T max(Collection<? extends T> c) "max$1";
  public static <T> T max(Collection<? extends T> c, Comparator<? super T> cmp) "max$2";
  public static <T extends Comparable<? super T>> T min(Collection<? extends T> c) "min$1";
  public static <T> T min(Collection<? extends T> c, Comparator<? super T> cmp) "min$2";
  public static int frequency(Collection<?> c, Object o);
  public static <T> Comparator<T> reverseOrder() "reverseOrder$0";
  public static <T> Comparator<T> reverseOrder(Comparator<T> c) "reverseOrder$1";
  public static <T> List<T> unmodifiableList(List<? extends T> list);
  public static <T> Set<T> unmodifiableSet(Set<? extends T> set);
  public static <K, V> Map<K, V> unmodifiableMap(Map<? extends K, ? extends V> map);
  public static <T> List<T> emptyList();
  public static <T> Set<T> emptySet();
  public static <K, V> Map<K, V> emptyMap();
  public static <T> List<T> singletonList(T o);
  public static <T> Set<T> singleton(T o);
  public static <T> List<T> nCopies(int n, T o);
  public static <T> boolean addAll(Collection<? super T> c, T... elements);
  public static <T> int binarySearch(List<? extends Comparable<? super T>> list, T key) "binarySearch$2";
  public static <T> int binarySearch(List<? extends T> list, T key, Comparator<? super T> c) "binarySearch$3";
  public static <T> void fill(List<? super T> list, T o);
  public static void rotate(List<?> list, int distance);
  public static boolean disjoint(Collection<?> a, Collection<?> b);
}
public final class Objects {
  public static boolean equals(Object a, Object b);
  public static int hash(Object... values);
  public static int hashCode(Object o);
  public static boolean isNull(Object o);
  public static boolean nonNull(Object o);
  public static <T> T requireNonNull(T o) "requireNonNull$1";
  public static <T> T requireNonNull(T o, String message) "requireNonNull$2";
  public static <T> T requireNonNullElse(T o, T def);
  public static String toString(Object o) "toString$1";
  public static String toString(Object o, String def) "toString$2";
  public static <T> int compare(T a, T b, Comparator<? super T> c);
  public static int checkIndex(int index, int length);
}
public class Random {
  public Random() "$init$0";
  public Random(long seed) "$init$1";
  public int nextInt() "nextInt$0";
  public int nextInt(int bound) "nextInt$1";
  public int nextInt(int origin, int bound) "nextInt$2";
  public long nextLong();
  public double nextDouble();
  public float nextFloat();
  public boolean nextBoolean();
  public double nextGaussian();
  public void setSeed(long seed);
}
public final class Optional<T> {
  public boolean isPresent();
  public boolean isEmpty();
  public T get();
  public T orElse(T other);
  public T orElseGet(java.util.function.Supplier<? extends T> s);
  public T orElseThrow() "orElseThrow$0";
  public void ifPresent(java.util.function.Consumer<? super T> c);
  public <U> Optional<U> map(java.util.function.Function<? super T, ? extends U> fn);
  public Optional<T> filter(java.util.function.Predicate<? super T> p);
  public static <T> Optional<T> of(T value);
  public static <T> Optional<T> ofNullable(T value);
  public static <T> Optional<T> empty();
}
public final class OptionalInt {
  public boolean isPresent();
  public boolean isEmpty();
  public int getAsInt();
  public int orElse(int other);
  public int orElseThrow() "orElseThrow$0";
  public void ifPresent(java.util.function.IntConsumer c);
}
public final class OptionalLong {
  public boolean isPresent();
  public long getAsLong();
  public long orElse(long other);
}
public final class OptionalDouble {
  public boolean isPresent();
  public boolean isEmpty();
  public double getAsDouble();
  public double orElse(double other);
}
public class NoSuchElementException extends RuntimeException {
  public NoSuchElementException() "$init$0";
  public NoSuchElementException(String message) "$init$S";
}
public class ConcurrentModificationException extends RuntimeException {
  public ConcurrentModificationException() "$init$0";
}
public class EmptyStackException extends RuntimeException {
  public EmptyStackException() "$init$0";
}
public final class StringJoiner {
  public StringJoiner(CharSequence sep) "$init$1";
  public StringJoiner(CharSequence sep, CharSequence prefix, CharSequence suffix) "$init$3";
  public StringJoiner add(CharSequence s);
  public int length();
  public String toString();
}
public class BitSet {
  public BitSet() "$init$0";
  public BitSet(int n) "$init$1";
  public void set(int i) "set$1";
  public void set(int i, boolean v) "set$2";
  public void clear(int i) "clear$1";
  public void clear() "clear$0";
  public boolean get(int i);
  public void flip(int i);
  public int cardinality();
  public int nextSetBit(int from);
  public int nextClearBit(int from);
  public int length();
  public boolean isEmpty();
}

package java.util.stream;
public interface Collector<T, A, R> {}
public interface IntStream {
  static IntStream range(int from, int to);
  static IntStream rangeClosed(int from, int to);
  static IntStream of(int... values);
  static IntStream iterate(int seed, java.util.function.IntUnaryOperator f) "iterate$2";
  int sum();
  java.util.OptionalDouble average();
  java.util.OptionalInt max();
  java.util.OptionalInt min();
  long count();
  IntStream map(java.util.function.IntUnaryOperator fn);
  IntStream filter(java.util.function.IntPredicate p);
  <U> Stream<U> mapToObj(java.util.function.IntFunction<? extends U> fn);
  LongStream mapToLong(java.util.function.IntToLongFunction fn);
  DoubleStream mapToDouble(java.util.function.IntToDoubleFunction fn);
  LongStream asLongStream();
  DoubleStream asDoubleStream();
  Stream<Integer> boxed();
  int[] toArray();
  void forEach(java.util.function.IntConsumer c);
  boolean anyMatch(java.util.function.IntPredicate p);
  boolean allMatch(java.util.function.IntPredicate p);
  boolean noneMatch(java.util.function.IntPredicate p);
  IntStream sorted();
  IntStream distinct();
  IntStream limit(long n);
  IntStream skip(long n);
  IntStream peek(java.util.function.IntConsumer c);
  int reduce(int identity, java.util.function.IntBinaryOperator op) "reduce$2";
  java.util.OptionalInt reduce(java.util.function.IntBinaryOperator op) "reduce$1";
  java.util.OptionalInt findFirst();
  java.util.OptionalInt findAny();
}
public interface LongStream {
  static LongStream range(long from, long to);
  static LongStream rangeClosed(long from, long to);
  static LongStream of(long... values);
  long sum();
  java.util.OptionalLong max();
  java.util.OptionalLong min();
  java.util.OptionalDouble average();
  long count();
  LongStream map(java.util.function.LongUnaryOperator fn);
  Stream<Long> boxed();
  long[] toArray();
  long reduce(long identity, java.util.function.LongBinaryOperator op);
}
public interface DoubleStream {
  static DoubleStream of(double... values);
  double sum();
  java.util.OptionalDouble average();
  java.util.OptionalDouble max();
  java.util.OptionalDouble min();
  long count();
  DoubleStream map(java.util.function.DoubleUnaryOperator fn);
  Stream<Double> boxed();
  double[] toArray();
  DoubleStream sorted();
}
public interface Stream<T> {
  static <T> Stream<T> of(T... values);
  static <T> Stream<T> empty();
  Stream<T> filter(java.util.function.Predicate<? super T> p);
  <R> Stream<R> map(java.util.function.Function<? super T, ? extends R> fn);
  IntStream mapToInt(java.util.function.ToIntFunction<? super T> fn);
  LongStream mapToLong(java.util.function.ToLongFunction<? super T> fn);
  DoubleStream mapToDouble(java.util.function.ToDoubleFunction<? super T> fn);
  <R> Stream<R> flatMap(java.util.function.Function<? super T, ? extends Stream<? extends R>> fn);
  IntStream flatMapToInt(java.util.function.Function<? super T, ? extends IntStream> fn);
  Stream<T> distinct();
  Stream<T> sorted() "sorted$0";
  Stream<T> sorted(Comparator<? super T> c) "sorted$1";
  Stream<T> limit(long n);
  Stream<T> skip(long n);
  Stream<T> peek(java.util.function.Consumer<? super T> c);
  void forEach(java.util.function.Consumer<? super T> c);
  Object[] toArray() "toArray$0";
  <A> A[] toArray(java.util.function.IntFunction<A[]> gen) "toArray$1";
  T reduce(T identity, java.util.function.BinaryOperator<T> op) "reduce$2";
  java.util.Optional<T> reduce(java.util.function.BinaryOperator<T> op) "reduce$1";
  <R, A> R collect(Collector<? super T, A, R> c);
  java.util.Optional<T> min(Comparator<? super T> c);
  java.util.Optional<T> max(Comparator<? super T> c);
  long count();
  boolean anyMatch(java.util.function.Predicate<? super T> p);
  boolean allMatch(java.util.function.Predicate<? super T> p);
  boolean noneMatch(java.util.function.Predicate<? super T> p);
  java.util.Optional<T> findFirst();
  java.util.Optional<T> findAny();
  java.util.List<T> toList();
}
public final class Collectors {
  public static <T> Collector<T, ?, java.util.List<T>> toList();
  public static <T> Collector<T, ?, java.util.Set<T>> toSet();
  public static Collector<CharSequence, ?, String> joining() "joining$0";
  public static Collector<CharSequence, ?, String> joining(CharSequence sep) "joining$1";
  public static Collector<CharSequence, ?, String> joining(CharSequence sep, CharSequence prefix, CharSequence suffix) "joining$3";
  public static <T, K> Collector<T, ?, java.util.Map<K, java.util.List<T>>> groupingBy(java.util.function.Function<? super T, ? extends K> fn) "groupingBy$1";
  public static <T, K, A, D> Collector<T, ?, java.util.Map<K, D>> groupingBy(java.util.function.Function<? super T, ? extends K> fn, Collector<? super T, A, D> down) "groupingBy$2";
  public static <T, K, D, A, M extends java.util.Map<K, D>> Collector<T, ?, M> groupingBy(java.util.function.Function<? super T, ? extends K> fn, java.util.function.Supplier<M> factory, Collector<? super T, A, D> down) "groupingBy$3";
  public static <T> Collector<T, ?, Long> counting();
  public static <T> Collector<T, ?, Integer> summingInt(java.util.function.ToIntFunction<? super T> fn);
  public static <T> Collector<T, ?, Long> summingLong(java.util.function.ToLongFunction<? super T> fn);
  public static <T> Collector<T, ?, Double> averagingInt(java.util.function.ToIntFunction<? super T> fn);
  public static <T, K, U> Collector<T, ?, java.util.Map<K, U>> toMap(java.util.function.Function<? super T, ? extends K> k, java.util.function.Function<? super T, ? extends U> v) "toMap$2";
  public static <T, K, U> Collector<T, ?, java.util.Map<K, U>> toMap(java.util.function.Function<? super T, ? extends K> k, java.util.function.Function<? super T, ? extends U> v, java.util.function.BinaryOperator<U> merge) "toMap$3";
  public static <T, U, A, R> Collector<T, ?, R> mapping(java.util.function.Function<? super T, ? extends U> fn, Collector<? super U, A, R> down);
  public static <T> Collector<T, ?, java.util.Map<Boolean, java.util.List<T>>> partitioningBy(java.util.function.Predicate<? super T> p);
  public static <T, C extends java.util.Collection<T>> Collector<T, ?, C> toCollection(java.util.function.Supplier<C> s);
}

package offleet;
public class ListNode {
  public int val;
  public ListNode next;
  public ListNode() "$init$0";
  public ListNode(int val) "$init$1";
  public ListNode(int val, ListNode next) "$init$2";
}
public class TreeNode {
  public int val;
  public TreeNode left;
  public TreeNode right;
  public TreeNode() "$init$0";
  public TreeNode(int val) "$init$1";
  public TreeNode(int val, TreeNode left, TreeNode right) "$init$3";
}
public class Node {
  public int val;
  public java.util.List<Node> neighbors;
  public Node() "$init$0";
  public Node(int val) "$init$1";
  public Node(int val, java.util.ArrayList<Node> neighbors) "$init$2";
}
`;
